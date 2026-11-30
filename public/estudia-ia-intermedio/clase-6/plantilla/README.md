# Laboratorio Estud-IA · mi clasificador

Página con tres pasos (probar, revisar, ajustar) para clasificación y pronóstico. Corre en el navegador: no hay servidor.

## Qué hay aquí
- `index.html`: la página. Ábrela con doble clic o publícala en Vercel.
- `datos/pliegos_ejemplo.csv`: datos **ficticios** de ejemplo (columnas `texto,etiqueta`).
- `notebooks/exportar_modelo.ipynb`: entrena en Colab y exporta `modelo.json`.
- `modelo_ejemplo.json`: modelo de ejemplo ya entrenado.

## Flujo
1. **Crear tu repo:** botón *Use this template → Create a new repository* (privado si tus datos no son ficticios).
2. **Clonar:** `git clone https://github.com/TU-USUARIO/TU-REPO.git`
3. **Trabajar con IA generativa:** abre la carpeta en Claude Code, Cursor o Copilot (o pega `README.md` e `index.html` en el chat). Pide cambios pequeños: tu CSV ficticio, los textos de la página. No cambies el formato de `modelo.json`.
4. **Entrenar:** abre el cuaderno en Colab, sube tu CSV, cambia solo lo marcado **CAMBIA**, ejecuta y descarga `modelo.json`. También puedes ajustar en la página y usar *Exportar este modelo*.
5. **Publicar:** `git add . && git commit -m "Mi modelo v1" && git push`. En Vercel: *Add New → Project* e importa el repo.

## Reglas
- Solo datos ficticios o anonimizados en repos públicos. Nunca llaves ni datos de clientes.
- Los modelos de la página son clásicos (TF-IDF). Un modelo pesado de Hugging Face se entrena en Colab; llevarlo a la web es un paso siguiente.
- Cambia una cosa a la vez y anota el resultado.
