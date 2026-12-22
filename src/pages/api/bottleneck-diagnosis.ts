import type { APIRoute } from 'astro';
import { fetchMailerLite, NO_SE_GUARDO, registrarFormulario } from '../../lib/funnel.ts';
import { calculateBottleneckDiagnosis } from '../../lib/bottleneck';
import Groq from 'groq-sdk';
import { MODELO_GROQ, frenarAbuso } from '../../lib/ia.ts';
import { isLikelySpam } from '../../lib/spam-filter';

export const POST: APIRoute = async (ctx) => {
  const { request } = ctx;
  const freno = await frenarAbuso(request, 'bottleneck-diagnosis');
  if (freno) return freno;

  try {
    const data = await request.json().catch(() => ({}));
    const {
      name = '',
      email = '',
      empresa = '',
      tamano = '',
      industria = '',
      pais = '',
      ciudad = '',
      proceso = '',
      frecuencia = '',
      tiempo = '',
      personas = '',
      impacto = '',
      esfuerzo = '',
      costoHora = '',
      frecuenciaRetrabajo = '',
      consecuenciaPrincipal = '',
      resultadoDeseado = '',
    } = data;
    
    const emailStr = typeof email === 'string' ? email.trim() : '';
    const nameStr = typeof name === 'string' ? name.trim() : '';
    const empresaStr = typeof empresa === 'string' ? empresa.trim() : '';

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailStr || !emailRegex.test(emailStr)) {
      return new Response(
        JSON.stringify({ error: 'Por favor ingresa un correo electrónico válido.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!nameStr || !empresaStr) {
      return new Response(
        JSON.stringify({ error: 'Faltan datos requeridos (nombre o empresa).' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const diagnosisBase = calculateBottleneckDiagnosis({
      proceso, frecuencia, tiempo, personas, impacto, esfuerzo,
      costoHora, frecuenciaRetrabajo, consecuenciaPrincipal, resultadoDeseado,
      name: nameStr, email: emailStr, empresa: empresaStr,
      tamano, industria, pais, ciudad,
    });

    // Bots: se responde con el diagnóstico calculado, pero no se llama a Groq ni se guarda nada.
    if (isLikelySpam({ email: emailStr, name: nameStr, empresa: empresaStr, honeypot: (data as any).website })) {
      return new Response(
        JSON.stringify({ success: true, diagnosis: diagnosisBase, aiReport: '', mailerliteSaved: false }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Primero a la base: si no queda guardado, no se muestra éxito.
    const registro = await registrarFormulario(ctx, {
      email: emailStr, nombre: nameStr, empresa: empresaStr, tipo: 'pedido_empresa', frente: 'empresas', formulario: 'diagnostico',
      detalle: { proceso, tamano, industria, pais, ciudad },
    });
    if (registro.estado === 'fallo') return new Response(JSON.stringify({ error: NO_SE_GUARDO }), { status: 503, headers: { 'Content-Type': 'application/json' } });

    // Generate AI Diagnostic Report
    let aiReport = '';
    const groqApiKey = process.env.GROQ_API_KEY;
    if (groqApiKey) {
      const groq = new Groq({ apiKey: groqApiKey });
      
      const prompt = `
        Genera un informe de diagnóstico operativo B2B para la empresa ${empresaStr} sobre el proceso "${proceso}".
        
        Datos del formulario:
        - Frecuencia: ${frecuencia}
        - Tiempo por ejecución: ${tiempo}
        - Personas: ${personas}
        - Impacto principal: ${impacto}
        - Esfuerzo percibido: ${esfuerzo}
        - Costo/hora estimado: ${costoHora}
        - Frecuencia de retrabajo: ${frecuenciaRetrabajo}
        - Consecuencia principal de fallas: ${consecuenciaPrincipal}
        - Resultado deseado: ${resultadoDeseado}
        
        Cálculos previos:
        - Horas estimadas/semana: ${diagnosisBase.weeklyHours}
        - Costo semanal estimado: ${diagnosisBase.costoSemanalEstimado ?? 'No calculable'}
        - Prioridad: ${diagnosisBase.prioridad}
        
        Responde exclusivamente en formato JSON válido con la siguiente estructura:
        {
          "resumenEjecutivo": "texto breve y directo",
          "hallazgos": [ { "hallazgo": "...", "tipoEvidencia": "...", "relevancia": "..." } ],
          "cargaOperativa": { "descripcion": "...", "datosDeclarados": "...", "valoresCalculados": "..." },
          "oportunidadesPriorizadas": [ { "oportunidad": "...", "problema": "...", "beneficio": "...", "primerPaso": "..." } ],
          "recomendaciones": [ "..." ],
          "queNoAutomatizar": "...",
          "queHariaPrimero": [ { "accion": "...", "motivo": "...", "siguientePaso": "..." } ],
          "proximosPasos": "..."
        }
        
        Mantén un tono profesional. Diferencia claramente hechos de hipótesis. No inventes datos que no se puedan deducir de lo anterior.
      `;
      
      // Also need to handle the JSON parsing in the completion call
      // The current code is not expecting JSON


      try {
        const chatCompletion = await groq.chat.completions.create({
          messages: [{ role: 'user', content: prompt }],
          model: MODELO_GROQ,
        });
        const content = chatCompletion.choices[0]?.message?.content ?? '{}';
        aiReport = JSON.parse(content);
      } catch (err) {
        console.error('Groq error:', err);
        aiReport = { error: 'No pudimos generar el informe personalizado.' };
      }

    }

    const rawToken = process.env.MAILERLITE_API_KEY || process.env.MAILERLITE_API_TOKEN || '';
    const apiToken = rawToken.trim();
    const groupId = (process.env.MAILERLITE_BOTTLENECK_GROUP_ID || '200080858699269701').trim();

    let mailerliteSuccess = false;

    if (apiToken && apiToken.length > 15 && apiToken !== 'undefined') {
      const mailerliteBody: any = {
        email: emailStr,
        fields: {
          name: nameStr,
          company: empresaStr,
          city: ciudad || undefined,
          country: pais || undefined,
          tamano_de_la_empresa: tamano || undefined,
          industria_sector: industria || undefined,
          diagnostico_proceso: diagnosisBase.proceso,
          diagnostico_horas_estimadassemana: Number(diagnosisBase.weeklyHours) || undefined,
        },
      };

      if (groupId) {
        mailerliteBody.groups = [groupId];
      }

      // El envío completo se anota aparte, para reintentarlo si MailerLite no responde.
      const envio = await registrarFormulario(ctx, {
        email: emailStr, tipo: 'pedido_empresa', frente: 'empresas', formulario: 'diagnostico-envio', mailerlite: mailerliteBody,
      });

      try {
        const mlResponse = await fetchMailerLite('https://connect.mailerlite.com/api/subscribers', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(mailerliteBody),
        });
        if (mlResponse.ok) {
          mailerliteSuccess = true;
          await envio.enviado();
        }
      } catch (mlErr) {
        console.error('[MailerLite Exception]:', mlErr);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        diagnosis: diagnosisBase,
        aiReport,
        mailerliteSaved: mailerliteSuccess,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error in /api/bottleneck-diagnosis:', error);
    return new Response(
      JSON.stringify({ error: 'Ocurrió un error inesperado al procesar el diagnóstico.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
