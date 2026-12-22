// Guía gratis de inducción con Gemini Notebook (Pablo, 22 dic 2026). Sin probar.
// Datos comprobados el 22 dic 2026 en blog.google, workspaceupdates.googleblog.com y el centro de ayuda de Google.
// El japonés no lo ha revisado nadie que lo hable.
import type { GuiaEnIdioma, Idioma } from "../lib/contenido-md.ts";

const bloque = (texto: string) => "```\n" + texto + "\n```";
const prompts = (lista: [string, string][]) => lista.map(([titulo, texto]) => `### ${titulo}\n\n${bloque(texto)}`).join("\n\n");

export const GUIA_TALENTOS: Record<Idioma, GuiaEnIdioma> = {
  es: {
    titulo: "Capacitemos a nuestros nuevos talentos con Gemini Notebook",
    descripcion: "Arma un cuaderno de inducción con los documentos de tu equipo para que quien llega pregunte, practique y vea de dónde sale cada respuesta.",
    borrador: "Borrador sin probar",
    aprendes: [
      "Cómo crear el cuaderno y cargar lo que tu equipo ya tiene escrito.",
      "Cuatro prompts para que las personas nuevas practiquen con citas.",
      "Qué puedes generar desde el mismo cuaderno, como audios, tarjetas y cuestionarios.",
    ],
    secciones: [
      { titulo: "Antes de empezar", md: "NotebookLM ahora se llama Gemini Notebook. Google anunció el cambio en julio de 2026 y los enlaces anteriores siguen funcionando. Antes de subir documentos internos, confirma con tu empresa qué se puede cargar ahí." },
      { titulo: "Paso 1. Crea el cuaderno de capacitación", md: "1. Entra a [Gemini Notebook](https://notebook.google.com/) con la cuenta de Google de tu trabajo.\n2. Crea un cuaderno nuevo. En inglés el botón dice **Create new notebook**.\n3. Ponle un nombre que diga para quién es, como `Inducción de dibujo en AutoCAD`.\n\nSi tu equipo usa la app de Gemini, tus cuadernos también aparecen ahí. Escribe `@Gemini Notebook` en el mensaje para que Gemini use uno." },
      { titulo: "Paso 2. Añade las fuentes", md: "En el panel izquierdo elige **Add sources**. Puedes usar\n\n- Archivos de tu equipo, como PDF, Word, PowerPoint, texto, imágenes o audios.\n- Documentos, presentaciones y hojas de Google Drive. Se actualizan solos cuando el archivo cambia.\n- Enlaces web y videos públicos de YouTube, como tutoriales o normas de referencia.\n- La búsqueda del cuaderno en la web o en Drive. Revisa los resultados antes de importarlos.\n- Libros de Google Play que hayas comprado y que lo permitan.\n\nCon cinco fuentes o más puede etiquetarlas. Usa las etiquetas para separar las normas de los ejemplos. La versión gratuita admite hasta 50 fuentes." },
      { titulo: "Paso 3. Carga lo que sabe tu equipo", md: "Sube tres grupos de documentos antes de invitar a nadie. El ejemplo es de AutoCAD, cámbialo por tu oficio.\n\n1. **Normas técnicas.** Capas, grosores de pluma y archivo CTB, escalas de impresión, bloques, unidades, cajetín y control de revisiones.\n2. **Material de quien capacita.** Guías internas, grabaciones de las sesiones, listas de entrega y criterios de aprobación.\n3. **Casos de referencia.** Planos modelo, errores frecuentes y entregas bien hechas." },
      { titulo: "Paso 4. Comparte el cuaderno y estos prompts", md: "Comparte el cuaderno con el botón **Share** y pasa estos prompts para practicar. Pide que abran cada cita antes de dar algo por cierto.\n\n" + prompts([
        ["Mapa de inducción", "Resume en una tabla las normas obligatorias de AutoCAD que hay en este cuaderno (capas, escalas, unidades y cajetín). Indica en qué fuente aparece cada regla."],
        ["Revisión antes de entregar", "Crea una lista de revisión para antes de entregar un plano, usando solo las fuentes cargadas. Separa lo obligatorio de lo recomendado."],
        ["Contradicciones", "Revisa todas las fuentes y dime dónde no coinciden o quedan dudas entre los parámetros de AutoCAD, las notas de quien capacita y los ejemplos. Cita cada caso."],
        ["Casos de práctica", "Plantéame tres casos de corrección de planos para alguien que empieza, uno por uno. Espera mi respuesta, evalúala y cita la fuente que la sustenta."],
      ]) },
      { titulo: "Paso 5. Saca material del mismo cuaderno", md: "En el panel **Studio** puedes generar\n\n- Resúmenes en audio. El modo para interrumpir y preguntar por voz solo está en inglés.\n- Videos explicativos. El formato cinematográfico solo está en inglés y para mayores de 18 años.\n- Mapas mentales para ver la estructura del temario.\n- Informes. Los interactivos solo funcionan en la web.\n- Tarjetas y cuestionarios. Las tarjetas guardan el avance.\n- Infografías y presentaciones.\n\nLo que ves puede cambiar según tu plan, tu edad y tu idioma. Revisa cada material antes de compartirlo, porque puede tener errores." },
    ],
  },
  en: {
    titulo: "Train your new hires with Gemini Notebook",
    descripcion: "Build an onboarding notebook with your team's documents so newcomers can ask, practice and see where each answer comes from.",
    borrador: "Untested draft",
    aprendes: [
      "How to create the notebook and load what your team already has in writing.",
      "Four prompts so newcomers can practice with citations.",
      "What you can generate from the same notebook, such as audio, flashcards and quizzes.",
    ],
    secciones: [
      { titulo: "Before you start", md: "NotebookLM is now called Gemini Notebook. Google announced the change in July 2026 and older links still work. Before uploading internal documents, confirm with your company what is allowed there." },
      { titulo: "Step 1. Create the training notebook", md: "1. Go to [Gemini Notebook](https://notebook.google.com/) with your work Google account.\n2. Click **Create new notebook**.\n3. Give it a name that says who it is for, such as `AutoCAD drafting onboarding`.\n\nIf your team uses the Gemini app, your notebooks show up there too. Type `@Gemini Notebook` in a message so Gemini uses one." },
      { titulo: "Step 2. Add sources", md: "In the left panel choose **Add sources**. You can use\n\n- Your team's files, such as PDF, Word, PowerPoint, text, images or audio.\n- Google Drive documents, slides and sheets. They update on their own when the file changes.\n- Web links and public YouTube videos, such as tutorials or reference standards.\n- The notebook's own search of the web or Drive. Check the results before importing them.\n- Google Play books you bought, when the title allows it.\n\nWith five or more sources it can label them. Use labels to keep standards apart from examples. The free version takes up to 50 sources." },
      { titulo: "Step 3. Load what your team knows", md: "Upload three groups of documents before inviting anyone. The example is AutoCAD, swap it for your trade.\n\n1. **Technical standards.** Layers, pen weights and CTB file, plot scales, blocks, units, title block and revision control.\n2. **The trainer's material.** Internal guides, session recordings, delivery checklists and approval criteria.\n3. **Reference cases.** Model drawings, common mistakes and good deliveries." },
      { titulo: "Step 4. Share the notebook and these prompts", md: "Share the notebook with the **Share** button and hand over these prompts for practice. Ask people to open each citation before taking anything as true.\n\n" + prompts([
        ["Onboarding map", "Summarize in a table the mandatory AutoCAD standards in this notebook (layers, scales, units and title block). Say which source each rule comes from."],
        ["Check before delivery", "Create a checklist to run before delivering a drawing, using only the uploaded sources. Separate what is required from what is recommended."],
        ["Contradictions", "Review all the sources and tell me where the AutoCAD settings, the trainer's notes and the examples disagree or leave doubts. Cite each case."],
        ["Practice cases", "Give me three drawing correction cases for a beginner, one at a time. Wait for my answer, assess it and cite the source that supports the assessment."],
      ]) },
      { titulo: "Step 5. Make material from the same notebook", md: "In the **Studio** panel you can generate\n\n- Audio overviews. The mode that lets you interrupt and ask by voice is English only.\n- Video overviews. The cinematic format is English only and for people over 18.\n- Mind maps to see the structure of the topics.\n- Reports. Interactive ones only work on the web.\n- Flashcards and quizzes. Flashcards keep your progress.\n- Infographics and slide decks.\n\nWhat you see can vary with your plan, age and language. Review every piece before sharing it, since it can contain mistakes." },
    ],
  },
  ja: {
    titulo: "Gemini Notebookで新しい仲間を育てる",
    descripcion: "チームの資料でオンボーディング用ノートブックを作り、新しく加わった人が質問し、練習し、回答の根拠を確認できるようにします。",
    borrador: "未検証の下書き",
    aprendes: [
      "ノートブックを作り、チームにある資料を読み込ませる方法。",
      "出典を確認しながら練習できる4つのプロンプト。",
      "同じノートブックから作れるもの。音声、フラッシュカード、クイズなど。",
    ],
    secciones: [
      { titulo: "始める前に", md: "NotebookLMはGemini Notebookという名前に変わりました。Googleは2026年7月にこの変更を発表し、以前のリンクも引き続き使えます。社内資料をアップロードする前に、何を入れてよいかを会社に確認してください。" },
      { titulo: "手順1 研修用ノートブックを作る", md: "1. 仕事用のGoogleアカウントで [Gemini Notebook](https://notebook.google.com/) を開きます。\n2. 新しいノートブックを作ります。英語表示のボタン名は **Create new notebook** です。\n3. `AutoCAD製図オンボーディング` のように、誰のためのものか分かる名前を付けます。\n\nチームがGeminiアプリを使っている場合、ノートブックはそちらにも表示されます。メッセージに `@Gemini Notebook` と入力すると、Geminiがノートブックを使います。" },
      { titulo: "手順2 ソースを追加する", md: "左のパネルで **Add sources** を選びます。次のものが使えます。\n\n- PDF、Word、PowerPoint、テキスト、画像、音声などのチームのファイル。\n- Googleドライブのドキュメント、スライド、スプレッドシート。元のファイルが変わると自動で更新されます。\n- 解説記事や参考基準などのウェブリンクと、公開されているYouTube動画。\n- ノートブック内の検索でウェブやドライブから探す。取り込む前に結果を確認してください。\n- 購入済みで対応しているGoogle Playの書籍。\n\nソースが5件以上になると、ラベルを付けられます。ラベルで基準と例を分けておきましょう。無料版で使えるソースは50件までです。" },
      { titulo: "手順3 チームの知識を読み込ませる", md: "人を招待する前に、3種類の資料をアップロードします。例はAutoCADです。自分たちの仕事に置き換えてください。\n\n1. **技術基準。** 画層、ペンの太さとCTBファイル、印刷尺度、ブロック、単位、図面枠、改訂管理。\n2. **指導担当者の資料。** 社内ガイド、研修の録音、納品チェックリスト、承認基準。\n3. **参考事例。** 手本の図面、よくある間違い、良い納品の例。" },
      { titulo: "手順4 ノートブックとプロンプトを共有する", md: "**Share** ボタンでノートブックを共有し、練習用に次のプロンプトを渡します。内容を正しいと判断する前に、引用元を開くように伝えてください。\n\n" + prompts([
        ["全体像の整理", "このノートブックにあるAutoCADの必須ルール(画層、尺度、単位、図面枠)を表にまとめてください。各ルールがどのソースにあるかも示してください。"],
        ["納品前の確認", "アップロードされたソースだけを使って、図面を納品する前のチェックリストを作ってください。必須の項目と推奨の項目を分けてください。"],
        ["矛盾の確認", "すべてのソースを確認し、AutoCADの設定、指導担当者のメモ、例の間で食い違いや不明点がある箇所を教えてください。それぞれ出典を示してください。"],
        ["練習問題", "初心者向けの図面修正の課題を3つ、1つずつ出してください。私の回答を待ってから評価し、その根拠となるソースを示してください。"],
      ]) },
      { titulo: "手順5 同じノートブックから教材を作る", md: "**Studio** パネルでは次のものを作れます。\n\n- 音声解説。途中で声で質問できるモードは英語のみです。\n- 動画解説。シネマティック形式は英語のみで、18歳以上が対象です。\n- テーマの構成が分かるマインドマップ。\n- レポート。インタラクティブ形式はウェブ版のみです。\n- フラッシュカードとクイズ。フラッシュカードは進み具合が保存されます。\n- インフォグラフィックとスライド資料。\n\n表示される機能は、プラン、年齢、言語によって異なります。間違いが含まれることがあるので、共有する前に必ず内容を確認してください。" },
    ],
  },
};
