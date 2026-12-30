/* ──────────────────────────────────────────────────────────────────
   Spain on Air · España en antena.

   85 Christmas and New Year speeches, 1936-2026, from
   data/spain/spain-on-air.json. Counts and rates are computed here from
   the word counts in that file. The full texts are not published: the page
   shows the quoted passages and the farewells, and links to the sources
   (see build/spain_on_air.py). The interpretation is written below, each
   text as an [English, Spanish] pair.

   Quotations are always the original Spanish. In English they carry
   the translation held in EN, keyed by the quotation; in Spanish they
   stand alone. The page redraws in place when the language changes and
   keeps the reader’s year, theme, words and open speech.
   ────────────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const SPL = window.SPL;
  const $ = (id) => document.getElementById(id);
  const T = (en, es) => SPL.t(en, es);
  const P = (pair) => (SPL.es ? pair[1] : pair[0]);
  const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const icon = (d, size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true">${d}</svg>`;
  const LEFT = '<path d="M20 12H5M11 5l-7 7 7 7"/>', RIGHT = '<path d="M4 12h15M13 5l7 7-7 7"/>', CLOSE = '<path d="M5 5l14 14M19 5L5 19"/>';

  const FIRST = 1936, LAST = 2026;
  const NAMES = ["Francisco Franco", "Juan Carlos I", "Felipe VI"];
  const SPANS = ["1936–74", "1975–2013", "2014–26"];
  const who = (y) => (y < 1975 ? 0 : y < 2014 ? 1 : 2);

  let S = [], notes = [], explicit = [], uses = {}, phrases = [], byYear = new Map();
  const state = { year: 1996, dial: 0, theme: 0, question: 0, first: "patria", second: "ciudadanos", mode: 0, period: 0, trend: 1979, read: 1996 };

  // The words offered on the dial: each with its headline and the side of
  // the dial where the headline has room.
  const DIAL = [
    { w: "patria", h: ["The homeland goes off air.", "La patria se va de antena."], side: "right" },
    { w: "Dios", h: ["God is last named in 2000.", "A Dios se le nombra por última vez en 2000."], side: "right" },
    { w: "paz", h: ["Peace fades to a whisper.", "La paz se queda en un susurro."], side: "right" },
    { w: "ciudadanos", h: ["Citizens come on air.", "Los ciudadanos entran en antena."], side: "left" },
    { w: "convivencia", h: ["Living together gets louder.", "La convivencia suena más fuerte."], side: "left" },
  ];

  /* ── What the page says ─────────────────────────────────────────── */

  const FLAGS = [
    ["¡Arriba España!", "¡Arriba España!"],
    ["Appeal to God", "Petición religiosa"],
    ["Foreign residents", "«Extranjeros»"],
    ["Basque, Catalan, Galician", "Euskera, catalán, gallego"],
  ];
  const FLAG_RX = ["arriba españa", "d[ií]os|señor|oraciones|pidámosle|intercesión|tenga también de su mano", "extranjeros", "Eguberri on|Bon Nadal|Boas Festas"];

  // Translations of the quotations, for the English page.
  const EN = {
    "pidiendo a Dios que nos proteja y nos ayude": "asking God to protect us and help us",
    "protege y tutela nuestros derechos y libertades": "protects and safeguards our rights and freedoms",
    "debemos defenderla, cuidarla, protegerla": "we must defend it, look after it, protect it",
    "Unas Instituciones sólidas que protejan a los ciudadanos": "Solid institutions that protect citizens",
    "Que Dios os depare a todos unas felices Pascuas": "May God grant you all a happy Christmas",
    "que Dios nos conceda": "may God grant us",
    "La misma felicidad que pido a Dios os conceda": "The same happiness I ask God to grant you",
    "el nacimiento del Hijo de Dios": "the birth of the Son of God",
    "de buena fe": "in good faith",
    "fe en Dios, con confianza en la inteligencia humana": "faith in God, with trust in human intelligence",
    "tener fe en el futuro": "to have faith in the future",
    "recuperen su confianza en las instituciones": "recover their confidence in the institutions",
    "otorgue o deniegue su confianza": "grant or withhold its confidence",
    "una inquietante crisis de confianza": "a worrying crisis of confidence",
    "conmemoramos el nacimiento de Cristo": "we commemorate the birth of Christ",
    "La Navidad simboliza el triunfo de la generosidad sobre el egoísmo": "Christmas symbolises the triumph of generosity over selfishness",
    "sus viviendas míseras": "their wretched homes",
    "En viviendas construidas": "In homes built",
    "facilitando el acceso a la vivienda": "making access to housing easier",
    "el acceso a la vivienda es un obstáculo": "access to housing is an obstacle",
    "tierra de encuentro, de cultura, de solidaridad y de esperanza": "a land of encounter, of culture, of solidarity and of hope",
    "en ese abrazo que representa nuestra democracia y nuestra convivencia": "in that embrace that represents our democracy and our life together",
    "la crisis de la vivienda, que impide atender la necesidad básica de un techo": "the housing crisis, which prevents the basic need for a roof from being met",
    "la discrepancia forma parte de la democracia": "disagreement is part of democracy",
    "la gestión de la inmigración, que preocupa a muchos españoles": "the management of immigration, which worries many Spaniards",
    "la dignidad de los inmigrantes y la protección de sus derechos básicos": "the dignity of immigrants and the protection of their basic rights",
    "Españoles": "Spaniards",
    "Buenas noches": "Good evening",
    "en él caben todos, a condición de que acepten y respeten los principios": "there is room in it for everyone, on condition that they accept and respect the principles",
    "esa España abierta en la que cabemos todos": "that open Spain in which there is room for us all",
    "un marco lo bastante amplio para que cupiéramos todos, toda nuestra diversidad": "a framework broad enough to hold us all, all our diversity",
    "El ser español vuelve a ser hoy en el mundo un timbre de nobleza": "Being Spanish is once again a mark of nobility in the world today",
    "el ser español vuelve a ser en el mundo un título importante": "being Spanish is once again an important title in the world",
    "el ser español vuelve a ser algo serio en el mundo": "being Spanish is once again something serious in the world",
    "Somos españoles, españoles de todas las regiones de nuestra patria": "We are Spaniards, Spaniards from every region of our homeland",
    "ser español no es sólo un título": "being Spanish is not only a title",
    "ganarse día a día, con el sacrificio por España y por cada uno de nuestros compatriotas": "earned day by day, through sacrifice for Spain and for each of our compatriots",
    "caben las distintas formas de sentirse español": "there is room for the different ways of feeling Spanish",
    "de ser y de sentirse parte de una misma comunidad política y social": "of being and feeling part of one political and social community",
    "los que estáis en nuestro campo y los que esperáis vuestra liberación": "those of you in our camp and those awaiting your liberation",
    "A los españoles alejados de nuestras tierras por meros enconos o resentimientos políticos": "To the Spaniards kept from our lands by mere grudges or political resentments",
    "reintegrarse a la vida y a la comunidad nacional": "rejoin national life and the national community",
    "españoles de todas las clases y de todas las ideas": "Spaniards of every class and every idea",
    "los proyectos totalitarios no tienen cabida en la España democrática": "totalitarian projects have no place in democratic Spain",
    "la sociedad vasca y el conjunto de la sociedad española": "Basque society and Spanish society as a whole",
    "todo ciudadano tiene derecho a pensar, a expresarse y defender sus ideas": "every citizen has the right to think, to speak and to defend their ideas",
    "Fuera de la Constitución no hay una España en paz y libertad": "Outside the Constitution there is no Spain in peace and freedom",
    "aquellas razas en que la codicia y el interés son el estigma": "those races marked by greed and self-interest",
    "hace siglos nos liberamos de tan pesada carga": "centuries ago we freed ourselves of so heavy a burden",
    "Si nosotros constituimos un pueblo católico": "If we constitute a Catholic people",
    "nosotros los cristianos": "we Christians",
    "para todos vosotros tiempo de felicidad": "a time of happiness for all of you",
    "sea cual sea su origen, raza, sexo, religión o credo": "whatever their origin, race, sex, religion or creed",
    "como ciudadanos, nos compromete y nos obliga a todos": "as citizens, it commits and binds us all",
    "a sus convicciones, y a su dignidad": "for their convictions, and for their dignity",
    "Si ellos querían ser españoles, España estaba dispuesta a ayudarles y a defenderles": "If they wanted to be Spanish, Spain was ready to help and defend them",
    "una Patria unida en la riqueza de su diversidad regional": "a homeland united in the richness of its regional diversity",
    "españoles de todas las regiones de nuestra patria": "Spaniards from every region of our homeland",
    "el amparo de las diferentes lenguas, culturas e instituciones de España": "the protection of Spain’s different languages, cultures and institutions",
    "la convivencia de nuestras lenguas": "our languages living side by side",
    "llevan, llevamos, a Cataluña en el corazón": "carry, we carry, Catalonia in our hearts",
    "las demás lenguas de España, que también explican nuestra identidad": "the other languages of Spain, which also explain our identity",
    "todos los catalanes, respetando la pluralidad": "all Catalans, respecting plurality",
    "meros enconos o resentimientos políticos": "mere grudges or political resentments",
    "protección y ayuda a nuestros emigrantes": "protection and help for our emigrants",
    "compatriotas que estáis fuera de España": "compatriots who are outside Spain",
    "los extranjeros que convivís con nosotros": "the foreigners who live alongside us",
    "cada uno de nosotros, incluidos los inmigrantes": "each of us, immigrants included",
    "nacidos aquí o venidos de fuera": "born here or come from abroad",
    "Quienes nos visitan, invierten aquí o deciden vivir entre nosotros": "Those who visit us, invest here or decide to live among us",
    "El esfuerzo de integración, que corresponde a todos": "The effort of integration, which falls to everyone",
    "Esta emigración, justificada en los hombres, no tiene razón de ser en las mujeres": "This emigration, justified in men, has no reason to exist in women",
    "todos los hombres y mujeres de España": "all the men and women of Spain",
    "A las mujeres, que iluminan y empujan nuestros hogares": "To the women, who light up and drive our homes",
    "mujeres y hombres hemos de dar la medida de nuestra disciplina y generosidad": "women and men, we must show the full measure of our discipline and generosity",
    "depositarias de la vida": "the custodians of life",
    "la incorporación de la mujer a nuestros Ejércitos": "the entry of women into our armed forces",
    "en un silencio tantas veces impuesto por el miedo": "in a silence so often imposed by fear",
    "igualdad real entre hombres y mujeres": "real equality between men and women",
    "desigualdad laboral entre hombres y mujeres": "inequality at work between men and women",
    "somos un país europeo": "we are a European country",
    "hemos contribuido decisivamente a la formación del concepto": "we have contributed decisively to forming the concept",
    "somos Europa, porque Europa nos necesita": "we are Europe, because Europe needs us",
    "somos Europa, y Europa se encuentra en estos momentos": "we are Europe, and Europe is at this moment",
    "Somos Europa, pero también necesitamos a Europa": "We are Europe, but we also need Europe",
    "un materialismo ateo": "an atheist materialism",
    "la colaboración hipócrita de la masonería atea": "the hypocritical collaboration of atheist Freemasonry",
    "rechazar y perseguir las manifestaciones de intolerancia, racismo, xenofobia": "reject and pursue displays of intolerance, racism, xenophobia",
    "los refugiados que llegan a nuestras fronteras huyendo de la guerra": "the refugees who reach our borders fleeing war",
    "A los ucranianos refugiados en nuestro país y a todos sus compatriotas": "To the Ukrainians sheltering in our country and to all their compatriots",
  };

  // Each theme: its name, its finding, its reading, its quotations.
  const THEMES = [
    { k: ["Protection", "Protección"], h: ["Who protects whom?", "¿Quién protege a quién?"],
      p: ["In 1994 the King asks God for protection. In 2018 the Constitution safeguards rights, and citizens must look after life together. In 2022 the duty runs both ways. Of Felipe VI’s 14 uses of forms of “proteger” (to protect), eight give the job to people, three to institutions or the law, and three leave it open.",
          "En 1994 el Rey pide protección a Dios. En 2018 la Constitución protege los derechos, y a los ciudadanos les toca cuidar la convivencia. En 2022 el deber va en las dos direcciones. De los 14 usos de formas de «proteger» en Felipe VI, ocho encargan la tarea a las personas, tres a las instituciones o a la ley y tres la dejan abierta."],
      q: [[1994, "pidiendo a Dios que nos proteja y nos ayude", "Juan Carlos I asks God to protect “us”.", "Juan Carlos I pide la protección de Dios para «nosotros»."],
          [2018, "protege y tutela nuestros derechos y libertades", "The one that protects is the Constitution.", "Quien protege es la Constitución."],
          [2018, "debemos defenderla, cuidarla, protegerla", "“It” is convivencia, the ability to live together. The task is everyone’s.", "Se refiere a la convivencia, y la tarea es de todos."],
          [2022, "Unas Instituciones sólidas que protejan a los ciudadanos", "Now the institutions must do the protecting.", "Ahora son las instituciones las que deben proteger."]] },
    { k: ["God", "Dios"], h: ["A rise before the fall", "Una subida antes de la caída"],
      p: ["God is named in 31 of Franco’s 33 speeches, 18 of Juan Carlos I’s 39 and none of Felipe VI’s 13. Divide Juan Carlos I’s reign into three groups of 13 speeches: the number that name God climbs from seven to eleven, then falls to zero. The farewell changes before the rest of the speech does. In 2026 Felipe VI quotes the Pope, but the words he picks describe Spain, and God stays unnamed.",
          "Dios aparece en 31 de los 33 discursos de Franco, en 18 de los 39 de Juan Carlos I y en ninguno de los 13 de Felipe VI. Si se divide el reinado de Juan Carlos I en tres grupos de 13 discursos, los que nombran a Dios suben de siete a once y después caen a cero. La despedida cambia antes que el resto del discurso. En 2026 Felipe VI cita al papa, pero las palabras que elige describen España, y a Dios sigue sin nombrarlo."],
      q: [[1953, "Que Dios os depare a todos unas felices Pascuas", "A petition, from Franco.", "Una petición, en boca de Franco."],
          [1974, "que Dios nos conceda", "Franco’s last speech, a prayer for unity and peace.", "El último discurso de Franco, una oración por la unidad y la paz."],
          [1996, "La misma felicidad que pido a Dios os conceda", "The last petition in a farewell.", "La última petición en una despedida."],
          [2000, "el nacimiento del Hijo de Dios", "The last time God is named, in the opening.", "La última vez que se nombra a Dios, al comienzo del discurso."],
          [2026, "tierra de encuentro, de cultura, de solidaridad y de esperanza", "Pope Leo XIV on Spain, quoted by Felipe VI. It is the only mention of a Pope by either king.", "El papa León XIV sobre España, citado por Felipe VI. Es la única mención de un papa en boca de los dos reyes."]] },
    { k: ["Faith", "Fe"], h: ["Even faith can be secular", "Hasta la fe puede ser laica"],
      p: ["Franco says “fe” (faith) 104 times. I read 34 as religious faith and another 34 as civic or personal confidence; the rest are idioms or stay uncertain. Juan Carlos I puts religious faith and human intelligence in the same sentence. All three of Felipe VI’s uses point to a civic or personal belief.",
          "Franco dice «fe» 104 veces. En 34 leo fe religiosa y en otras 34, confianza cívica o personal; el resto son frases hechas o casos dudosos. Juan Carlos I pone la fe religiosa y la inteligencia humana en la misma frase. Los tres usos de Felipe VI apuntan a una convicción cívica o personal."],
      q: [[1953, "de buena fe", "A set phrase, with no religion in it.", "Una frase hecha, sin religión."],
          [1989, "fe en Dios, con confianza en la inteligencia humana", "Both kinds of belief, side by side.", "Las dos formas de creer, una junto a otra."],
          [2016, "tener fe en el futuro", "Here the object of faith is the future.", "Aquí el objeto de la fe es el futuro."]] },
    { k: ["Trust", "Confianza"], h: ["Trust can signal a crisis", "La confianza puede delatar una crisis"],
      p: ["“Confianza” (trust, confidence) is in every Felipe VI speech from 2014 to 2025, and in 2026, for the first time, it is missing. The same word can name a goal, a parliamentary procedure or a loss. A changing count says how much attention trust receives. Only the sentence says why.",
          "«Confianza» está en todos los discursos de Felipe VI de 2014 a 2025, y en 2026 falta por primera vez. La misma palabra puede nombrar un objetivo, un trámite parlamentario o una pérdida. Que el recuento suba o baje dice cuánta atención recibe la confianza. Solo la frase dice por qué."],
      q: [[2014, "recuperen su confianza en las instituciones", "A goal: confidence to be restored.", "Un objetivo: recuperar la confianza."],
          [2019, "otorgue o deniegue su confianza", "A procedure: Parliament votes on a candidate.", "Un trámite: el Congreso vota a un candidato."],
          [2025, "una inquietante crisis de confianza", "A loss: the diagnosis of mistrust.", "Una pérdida: el diagnóstico de la desconfianza."]] },
    { k: ["Christmas", "Navidad"], h: ["The moral appeal survives", "La llamada moral sobrevive"],
      p: ["Juan Carlos I first stops closing with a prayer. References to Christ last a little longer. By 2012 he explains the holiday as a choice between generosity and selfishness. The moral appeal survives the prayers. In 2026 its image is an embrace: Felipe VI says “abrazo” or “abrazos” six times, after never using the word in 12 speeches.",
          "Juan Carlos I deja primero de despedirse con una oración. Las referencias a Cristo duran algo más. En 2012 explica la fiesta como una elección entre la generosidad y el egoísmo. La llamada moral sobrevive a las oraciones. En 2026 su imagen es un abrazo: Felipe VI dice «abrazo» o «abrazos» seis veces, después de 12 discursos sin usar la palabra."],
      q: [[1996, "La misma felicidad que pido a Dios os conceda", "Happiness is something God can grant.", "La felicidad es algo que Dios puede conceder."],
          [1998, "conmemoramos el nacimiento de Cristo", "The Nativity is still in the farewell.", "La Natividad sigue en la despedida."],
          [2012, "La Navidad simboliza el triunfo de la generosidad sobre el egoísmo", "Christmas becomes an argument for generosity.", "La Navidad pasa a ser un argumento a favor de la generosidad."],
          [2026, "en ese abrazo que representa nuestra democracia y nuestra convivencia", "The embrace stands for democracy itself.", "El abrazo representa a la propia democracia."]] },
    { k: ["Housing", "Vivienda"], h: ["From building homes to getting one", "De construir viviendas a conseguir una"],
      p: ["The question changes with the speaker. Franco describes wretched housing, then reports how much has been built. The exact phrase “acceso a la vivienda” (access to housing) occurs in 2003, 2005 and 2006, and returns in every speech from 2023 to 2025. In 2026 Felipe VI drops it and says “crisis” instead. Any figure inside a speech is the speaker’s own.",
          "La pregunta cambia con quien habla. Franco describe viviendas míseras y después presume de cuántas se han construido. La expresión exacta «acceso a la vivienda» aparece en 2003, 2005 y 2006, y vuelve en todos los discursos de 2023 a 2025. En 2026 Felipe VI la abandona y habla de «crisis». Las cifras que contienen los discursos son de quien habla."],
      q: [[1939, "sus viviendas míseras", "Franco evokes harsh living conditions.", "Franco evoca unas condiciones de vida durísimas."],
          [1962, "En viviendas construidas", "Homes built become a measure of achievement.", "Las viviendas construidas se vuelven medida del éxito."],
          [2003, "facilitando el acceso a la vivienda", "Juan Carlos I calls for easier access.", "Juan Carlos I pide facilitar el acceso."],
          [2025, "el acceso a la vivienda es un obstáculo", "Felipe VI ties housing to young people’s plans.", "Felipe VI vincula la vivienda a los proyectos de los jóvenes."],
          [2026, "la crisis de la vivienda, que impide atender la necesidad básica de un techo", "The first speech to call it a housing crisis.", "El primer discurso que habla de «crisis de la vivienda»."]] },
    { k: ["The opening", "El saludo"], h: ["From “Spaniards” to “Good evening”", "De «Españoles» a «Buenas noches»"],
      p: ["In 29 of Franco’s 33 texts the first word is “Españoles”. Only one royal text opens that way. “Buenas noches” opens every transcript from 2007 onward. A national label gives way to a greeting that anyone watching can receive.",
          "En 29 de los 33 textos de Franco la primera palabra es «Españoles». Solo un texto de los reyes empieza así. «Buenas noches» abre todas las transcripciones desde 2007. Una etiqueta nacional deja paso a un saludo que puede recibir cualquiera que esté viendo la televisión."],
      q: [[1974, "Españoles", "Franco addresses a nation.", "Franco se dirige a una nación."],
          [1978, "Españoles", "The one royal speech that opens the same way.", "El único discurso de un rey que empieza igual."],
          [2007, "Buenas noches", "The unbroken run of “good evening” begins.", "Empieza la serie ininterrumpida de «buenas noches»."],
          [2026, "Buenas noches", "Felipe VI keeps the greeting.", "Felipe VI mantiene el saludo."]] },
  ];

  // Each question: its name, its heading, its reading, then one
  // [reading, quotations] per speaker, in the order of NAMES.
  const QUESTIONS = [
    { k: ["Being Spanish", "Ser español"], h: ["Everyone fits. On whose terms?", "Caben todos. ¿En qué condiciones?"],
      p: ["In 1972 Franco says “everyone fits” inside his regime, on condition of accepting its principles. In 2013 Juan Carlos I says “we all fit”. In 2025 Felipe VI recalls a constitutional framework meant to make room for all.",
          "En 1972 Franco dice que en su régimen «caben todos», a condición de aceptar sus principios. En 2013 Juan Carlos I dice que «cabemos todos». En 2025 Felipe VI recuerda un marco constitucional pensado para que cupieran todos."],
      v: [
        [["Franco tells listeners that being Spanish commands respect abroad again. The repeated “vuelve” (is once again) imagines a status Spain once had, lost and recovered.",
          "Franco dice a los oyentes que ser español vuelve a imponer respeto en el mundo. Ese «vuelve» repetido imagina un prestigio que España tuvo, perdió y recuperó."],
          [[1972, "en él caben todos, a condición de que acepten y respeten los principios"], [1947, "El ser español vuelve a ser hoy en el mundo un timbre de nobleza"], [1960, "el ser español vuelve a ser en el mundo un título importante"], [1966, "el ser español vuelve a ser algo serio en el mundo"]]],
        [["Juan Carlos I takes up the same word, “título”. Birth and papers are not enough for his moral ideal: he asks for daily sacrifice for Spain and for each compatriot. Who can judge whether someone has done enough?",
          "Juan Carlos I recoge la misma palabra, «título». Para su ideal moral no bastan el nacimiento ni los papeles: pide un sacrificio diario por España y por cada compatriota. ¿Quién puede juzgar si alguien ha hecho lo suficiente?"],
          [[2013, "esa España abierta en la que cabemos todos"], [1979, "Somos españoles, españoles de todas las regiones de nuestra patria"], [1980, "ser español no es sólo un título"], [1980, "ganarse día a día, con el sacrificio por España y por cada uno de nuestros compatriotas"]]],
        [["Felipe VI makes room for different attachments within one political community. The invitation still assumes some attachment to Spain, and leaves open where someone who feels no Spanish identity fits.",
          "Felipe VI da cabida a distintas formas de apego dentro de una misma comunidad política. La invitación sigue dando por hecho algún apego a España, y deja abierto dónde encaja quien no se siente español."],
          [[2025, "un marco lo bastante amplio para que cupiéramos todos, toda nuestra diversidad"], [2015, "caben las distintas formas de sentirse español"], [2015, "de ser y de sentirse parte de una misma comunidad política y social"]]],
      ] },
    { k: ["Dissent", "Disidencia"], h: ["Can an opponent belong?", "¿Puede pertenecer un adversario?"],
      p: ["The speeches draw different lines around people, political projects and the rules of debate.",
          "Los discursos trazan líneas distintas en torno a las personas, los proyectos políticos y las reglas del debate."],
      v: [
        [["In 1936 Franco imagines two audiences: his side, and those waiting for his side to win. A committed opponent has no place in that greeting. In 1947 political exiles are still Spanish, yet he says they must rejoin the national community.",
          "En 1936 Franco imagina dos públicos: su bando y quienes esperan que su bando gane. Un adversario convencido no cabe en ese saludo. En 1947 los exiliados políticos siguen siendo españoles, pero les dice que deben reintegrarse en la comunidad nacional."],
          [[1936, "los que estáis en nuestro campo y los que esperáis vuestra liberación"], [1947, "A los españoles alejados de nuestras tierras por meros enconos o resentimientos políticos"], [1947, "reintegrarse a la vida y a la comunidad nacional"]]],
        [["The invitation extends across political opinions. In 2011 he rejects totalitarian projects in a passage on terrorism. He places Basque society among the defenders of freedom, and so refuses to equate a whole population with violence.",
          "La invitación alcanza a todas las opiniones políticas. En 2011 rechaza los proyectos totalitarios en un pasaje sobre el terrorismo. Sitúa a la sociedad vasca entre quienes defienden la libertad y se niega así a identificar a toda una población con la violencia."],
          [[1985, "españoles de todas las clases y de todas las ideas"], [2011, "los proyectos totalitarios no tienen cabida en la España democrática"], [2011, "la sociedad vasca y el conjunto de la sociedad española"]]],
        [["Felipe VI affirms citizens’ freedom to defend their ideas. In the same speech he makes a peaceful, free Spain unimaginable outside the Constitution. He rules out a political future without saying that a dissenter ceases to be Spanish. In 2026 disagreement itself becomes part of democracy.",
          "Felipe VI afirma la libertad de los ciudadanos para defender sus ideas. En el mismo discurso, una España en paz y en libertad resulta inimaginable fuera de la Constitución. Descarta un futuro político sin decir que quien disiente deje de ser español. En 2026 la propia discrepancia pasa a formar parte de la democracia."],
          [[2023, "todo ciudadano tiene derecho a pensar, a expresarse y defender sus ideas"], [2023, "Fuera de la Constitución no hay una España en paz y libertad"], [2026, "la discrepancia forma parte de la democracia"]]],
      ] },
    { k: ["Faith", "Fe"], h: ["Does Spain share a faith?", "¿Comparte España una fe?"],
      p: ["The word that follows “we” can change who is speaking and who is listening.",
          "La palabra que sigue a «nosotros» puede cambiar quién habla y quién escucha."],
      v: [
        [["Franco grounds politics in a Catholic definition of the people. An earlier antisemitic passage attributes greed to entire groups and celebrates the Catholic Monarchs for ridding “us” of a supposed burden. I read it as an indirect attack on Jews.",
          "Franco asienta la política en una definición católica del pueblo. Un pasaje anterior, antisemita, atribuye la codicia a grupos enteros y celebra que los Reyes Católicos «nos» librasen de una supuesta carga. Lo leo como un ataque indirecto a los judíos."],
          [[1939, "aquellas razas en que la codicia y el interés son el estigma"], [1939, "hace siglos nos liberamos de tan pesada carga"], [1955, "Si nosotros constituimos un pueblo católico"]]],
        [["In 2001 he counts himself among Christians while wishing everyone happiness. In 2006 religion is one of several differences across which each person’s dignity deserves protection.",
          "En 2001 se incluye entre los cristianos mientras desea felicidad a todos. En 2006 la religión es una de las diferencias por encima de las cuales la dignidad de cada persona merece protección."],
          [[2001, "nosotros los cristianos"], [2001, "para todos vosotros tiempo de felicidad"], [2006, "sea cual sea su origen, raza, sexo, religión o credo"]]],
        [["Felipe VI makes citizens the bearers of mutual obligations. He asks for respect for people’s convictions without naming a creed. That language leaves room for many beliefs, though it says little about any particular religious minority.",
          "Felipe VI hace de los ciudadanos los portadores de obligaciones mutuas. Pide consideración hacia las convicciones de cada cual sin nombrar un credo. Ese lenguaje deja sitio a muchas creencias, aunque dice poco de cualquier minoría religiosa concreta."],
          [[2020, "como ciudadanos, nos compromete y nos obliga a todos"], [2022, "a sus convicciones, y a su dignidad"]]],
      ] },
    { k: ["Territory", "Territorio"], h: ["Who speaks for a region?", "¿Quién habla por una región?"],
      p: ["Even Franco praises regional diversity. The revealing difference is who gets to say “we”.",
          "Hasta Franco elogia la diversidad regional. La diferencia reveladora está en quién puede decir «nosotros»."],
      v: [
        [["Discussing African territories, Franco speaks of their inhabitants as “they”, people Spain might help if they wished to be Spanish. In 1974 he praises regional diversity inside a united homeland. The two passages grant different degrees of belonging.",
          "Al hablar de los territorios africanos, Franco se refiere a sus habitantes como «ellos», gente a la que España ayudaría si quisiera ser española. En 1974 elogia la diversidad regional dentro de una patria unida. Los dos pasajes conceden grados distintos de pertenencia."],
          [[1963, "Si ellos querían ser españoles, España estaba dispuesta a ayudarles y a defenderles"], [1974, "una Patria unida en la riqueza de su diversidad regional"]]],
        [["In 1979 the regions supply members of a single Spanish people. By 2013 the languages themselves belong to “us”. The shift turns cultural difference into something the speaker claims to share.",
          "En 1979 las regiones aportan miembros a un único pueblo español. En 2013 son las propias lenguas las que son «nuestras». El giro convierte la diferencia cultural en algo que quien habla dice compartir."],
          [[1979, "españoles de todas las regiones de nuestra patria"], [2012, "el amparo de las diferentes lenguas, culturas e instituciones de España"], [2013, "la convivencia de nuestras lenguas"]]],
        [["“They carry, we carry.” Felipe VI steps into the group that loves Catalonia. He imagines affection in both directions and later asks representatives to respect plurality. These are his descriptions of what Catalans feel. We do not hear Catalans answer.",
          "«Llevan, llevamos». Felipe VI se incluye en el grupo que quiere a Cataluña. Imagina un afecto recíproco y más tarde pide a los representantes que respeten la pluralidad. Es su descripción de lo que sienten los catalanes. No oímos su respuesta."],
          [[2014, "llevan, llevamos, a Cataluña en el corazón"], [2015, "las demás lenguas de España, que también explican nuestra identidad"], [2017, "todos los catalanes, respetando la pluralidad"]]],
      ] },
    { k: ["Migration", "Migración"], h: ["One of us, or here with us?", "¿Uno de nosotros o entre nosotros?"],
      p: ["In 2001 Juan Carlos I first says “we Christians”. Later in the same speech “each of us” explicitly includes immigrants, when he hands out responsibilities.",
          "En 2001 Juan Carlos I dice primero «nosotros los cristianos». Más adelante, en el mismo discurso, «cada uno de nosotros» incluye expresamente a los inmigrantes, al repartir responsabilidades."],
      v: [
        [["Workers abroad remain “our emigrants” and deserve protection. Political exiles are invited back in language that trivialises why they left. For the speaker, the reason for leaving matters.",
          "Los trabajadores en el extranjero siguen siendo «nuestros emigrantes» y merecen protección. A los exiliados políticos se les invita a volver con un lenguaje que trivializa por qué se fueron. Para quien habla, el motivo de la marcha importa."],
          [[1947, "meros enconos o resentimientos políticos"], [1955, "protección y ayuda a nuestros emigrantes"]]],
        [["In 1997 Spaniards abroad remain compatriots. Foreigners living in Spain receive the same wish but stand, grammatically, beside “us”. In 2001 immigrants enter a shared “we” when it comes to obligations.",
          "En 1997 los españoles que están fuera siguen siendo compatriotas. Los extranjeros que viven en España reciben el mismo deseo, pero la gramática los coloca junto a «nosotros». En 2001 los inmigrantes entran en un «nosotros» común cuando se trata de obligaciones."],
          [[1997, "compatriotas que estáis fuera de España"], [1997, "los extranjeros que convivís con nosotros"], [2001, "nosotros los cristianos"], [2001, "cada uno de nosotros, incluidos los inmigrantes"]]],
        [["People from elsewhere help build the country in 2015. In 2019 those who choose to live here appear beside visitors and investors as witnesses to Spain’s merits. In 2024 integration is everyone’s task, tied to rules and to human dignity. In 2026 the same passage gives “many Spaniards” the worry and immigrants the dignity and the rights: they are spoken about, not spoken to.",
          "En 2015 quienes vienen de fuera ayudan a construir el país. En 2019 quienes deciden vivir aquí aparecen junto a visitantes e inversores como testigos de los méritos de España. En 2024 la integración es tarea de todos, ligada a las normas y a la dignidad humana. En 2026 un mismo pasaje atribuye la preocupación a «muchos españoles» y la dignidad y los derechos a los inmigrantes: se habla de ellos, no con ellos."],
          [[2015, "nacidos aquí o venidos de fuera"], [2019, "Quienes nos visitan, invierten aquí o deciden vivir entre nosotros"], [2024, "El esfuerzo de integración, que corresponde a todos"], [2026, "la gestión de la inmigración, que preocupa a muchos españoles"], [2026, "la dignidad de los inmigrantes y la protección de sus derechos básicos"]]],
      ] },
    { k: ["Gender", "Género"], h: ["What roles do women receive?", "¿Qué papeles reciben las mujeres?"],
      p: ["Listen for who travels, who keeps a household going and who is asked to tackle inequality.",
          "Atención a quién viaja, quién sostiene un hogar y a quién se pide que combata la desigualdad."],
      v: [
        [["Franco greets both men and women. Yet on work abroad he justifies men’s emigration and dismisses women’s, pointing them towards service jobs in Spanish cities.",
          "Franco saluda a hombres y mujeres. Pero, al hablar del trabajo en el extranjero, justifica la emigración de ellos y descarta la de ellas, a las que remite al servicio en las ciudades españolas."],
          [[1964, "Esta emigración, justificada en los hombres, no tiene razón de ser en las mujeres"], [1972, "todos los hombres y mujeres de España"]]],
        [["The domestic tribute of 1977 sits beside a more complicated 1979 speech: both sexes share work and family duties, yet only women are singled out as custodians of life. Later, military service enters the picture.",
          "El homenaje doméstico de 1977 convive con un discurso más complejo en 1979: ambos sexos comparten trabajo y deberes familiares, pero solo a las mujeres se las señala como depositarias de la vida. Más tarde entra en escena el servicio militar."],
          [[1977, "A las mujeres, que iluminan y empujan nuestros hogares"], [1979, "mujeres y hombres hemos de dar la medida de nuestra disciplina y generosidad"], [1979, "depositarias de la vida"], [2008, "la incorporación de la mujer a nuestros Ejércitos"]]],
        [["A tribute to what women give becomes a question about what society owes them. Felipe VI names fear and violence, then calls for equality and raises inequality at work. These passages frame gender in binary terms.",
          "El homenaje a lo que dan las mujeres se convierte en una pregunta sobre lo que la sociedad les debe. Felipe VI nombra el miedo y la violencia, después pide igualdad y señala la desigualdad laboral. Estos pasajes plantean el género en términos binarios."],
          [[2017, "en un silencio tantas veces impuesto por el miedo"], [2018, "igualdad real entre hombres y mujeres"], [2019, "desigualdad laboral entre hombres y mujeres"]]],
      ] },
    { k: ["Europe", "Europa"], h: ["Who needs whom in Europe?", "¿Quién necesita a quién en Europa?"],
      p: ["Two kings use the same words, “somos Europa” (we are Europe), and reverse the direction of need.",
          "Dos reyes usan las mismas palabras, «somos Europa», e invierten quién necesita a quién."],
      v: [
        [["Franco claims that Spain helped form the very idea of Europe. It is a claim to historical authorship, independent of any institution of his time.",
          "Franco sostiene que España ayudó a formar la idea misma de Europa. Reivindica una autoría histórica, al margen de cualquier institución de su tiempo."],
          [[1969, "somos un país europeo"], [1969, "hemos contribuido decisivamente a la formación del concepto"]]],
        [["Juan Carlos I first identifies Spain with Europe, then separates the two to insist that Europe needs Spain. One sentence claims both membership and national weight.",
          "Juan Carlos I identifica primero a España con Europa y después las separa para insistir en que Europa necesita a España. Una sola frase reclama pertenencia y peso nacional."],
          [[1992, "somos Europa, porque Europa nos necesita"]]],
        [["Felipe VI repeats the equation, then reverses the need in 2022: now Spain needs Europe. The same two words can support a different argument about national autonomy.",
          "Felipe VI repite la ecuación y en 2022 invierte la necesidad: ahora es España la que necesita a Europa. Las mismas dos palabras sirven a otro argumento sobre la autonomía nacional."],
          [[2017, "somos Europa, y Europa se encuentra en estos momentos"], [2022, "Somos Europa, pero también necesitamos a Europa"]]],
      ] },
    { k: ["Silences", "Silencios"], h: ["Who goes unnamed?", "¿A quién no se nombra?"],
      p: ["None of the 85 speeches contains “gitano” (Roma), “musulmán” (Muslim), their feminines or plurals, or the phrases “orientación sexual” and “identidad de género”. A gap in naming cannot tell us whether someone felt welcome.",
          "Ninguno de los 85 discursos contiene «gitano», «musulmán», sus femeninos o plurales, ni las expresiones «orientación sexual» e «identidad de género». Que no se nombre a alguien no nos dice si se sintió acogido."],
      v: [
        [["The only two uses of forms of “ateo” (atheist) present materialism and Freemasonry as threats. Neither addresses people who live without faith. A word count alone would invent an audience.",
          "Los dos únicos usos de formas de «ateo» presentan el materialismo y la masonería como amenazas. Ninguno se dirige a quienes viven sin fe. Un simple recuento de palabras inventaría un público."],
          [[1949, "un materialismo ateo"], [1951, "la colaboración hipócrita de la masonería atea"]]],
        [["Juan Carlos I condemns racism and xenophobia in a passage about foreign residents, and later extends dignity across religious differences. The harm or the principle gets a name; particular minorities do not.",
          "Juan Carlos I condena el racismo y la xenofobia en un pasaje sobre los residentes extranjeros, y más tarde extiende la dignidad por encima de las diferencias religiosas. El daño o el principio tienen nombre; las minorías concretas, no."],
          [[1994, "rechazar y perseguir las manifestaciones de intolerancia, racismo, xenofobia"], [2006, "sea cual sea su origen, raza, sexo, religión o credo"]]],
        [["In 2015 refugees appear as a group arriving at the border. In 2022 Felipe VI sends a message to Ukrainians sheltering in Spain and to their compatriots. Being named still leaves the question of membership open.",
          "En 2015 los refugiados aparecen como un grupo que llega a la frontera. En 2022 Felipe VI envía un mensaje a los ucranianos refugiados en España y a sus compatriotas. Que se los nombre deja aún abierta la cuestión de la pertenencia."],
          [[2015, "los refugiados que llegan a nuestras fronteras huyendo de la guerra"], [2022, "A los ucranianos refugiados en nuestro país y a todos sus compatriotas"]]],
      ] },
  ];

  const PAIRS = [
    { k: ["Nation", "Nación"], w: ["patria", "ciudadanos"],
      p: ["Early in Juan Carlos I’s reign “patria” (homeland) outnumbers “ciudadanos” (citizens) 43 to 9. In his last 20 speeches the balance reverses, 8 to 44. Choose his name under Period to compare the two halves.",
          "Al principio del reinado de Juan Carlos I, «patria» supera a «ciudadanos» por 43 a 9. En sus últimos 20 discursos la relación se invierte, 8 a 44. Elige su nombre en Periodo para comparar las dos mitades."] },
    { k: ["Faith and trust", "Fe y confianza"], w: ["Dios", "confianza"],
      p: ["“Confianza” (trust) does not rise straight after the last closing prayer to “Dios” (God). The exact word appears in every speech from 2005 to 2025, and is missing in 2026.",
          "«Confianza» no sube justo después de la última despedida con una oración. La palabra exacta aparece en todos los discursos de 2005 a 2025, y falta en 2026."] },
    { k: ["Life together", "Vida en común"], w: ["convivencia", "Constitución"],
      p: ["“Convivencia” (living together) and “Constitución” (Constitution) can appear side by side. Felipe VI uses the first in all 13 speeches and the second in 12.",
          "«Convivencia» y «Constitución» pueden aparecer una junto a otra. Felipe VI usa la primera en sus 13 discursos y la segunda en 12."] },
    { k: ["Conflict", "Conflicto"], w: ["enemigos", "víctimas"],
      p: ["“Enemigos” (enemies) against “víctimas” (victims). Open a year at its source to see who the speaker says has been harmed.",
          "«Enemigos» frente a «víctimas». Abre un año en su fuente para ver a quién considera dañado quien habla."] },
    { k: ["Family", "Familia"], w: ["mi familia", "la Reina"],
      p: ["Juan Carlos I says “mi familia” (my family) in 27 speeches. Felipe VI mentions “la Reina” (the Queen) in all 13 of his. A generic label can fade while a relative is named more often.",
          "Juan Carlos I dice «mi familia» en 27 discursos. Felipe VI menciona a «la Reina» en los 13 suyos. Una etiqueta genérica puede apagarse mientras se nombra más a alguien en concreto."] },
    { k: ["Housing", "Vivienda"], w: ["viviendas", "acceso a la vivienda"],
      p: ["“Viviendas” counts homes. “Acceso a la vivienda” (access to housing) asks who can get one. Both count the exact form.",
          "«Viviendas» cuenta casas. «Acceso a la vivienda» pregunta quién puede conseguir una. Las dos cuentan la forma exacta."] },
    { k: ["Europe", "Europa"], w: ["Europa", "Unión Europea"],
      p: ["The name of the continent and the name of the political union carry different meanings. Read the peaks at their source.",
          "El nombre del continente y el de la unión política no significan lo mismo. Lee los picos en su fuente."] },
  ];

  const MODES = [["Per 1,000 words", "Por cada 1.000 palabras"], ["Mentions", "Menciones"], ["Speeches that use it", "Discursos que la usan"]];

  const OCCASION = { "Christmas Eve": "Nochebuena", "Year-end / New Year": "Fin de año / Año Nuevo", "New Year’s Eve": "Nochevieja", "New Year’s Day": "Año Nuevo" };
  const LABELS = {
    "Providence or thanks": "providencia o agradecimiento", "Civic or personal confidence": "confianza cívica o personal",
    "Petition or blessing": "petición o bendición", "Religious faith": "fe religiosa", "Authority or duty": "autoridad o deber",
    "Mixed or unclear": "mixto o dudoso", "Collective or personal action": "acción colectiva o personal", "Faith or worship": "fe o culto",
    "Idiom": "frase hecha", "Agent left open": "sin agente claro", "God or the Lord": "Dios o el Señor",
    "Institutions or law": "instituciones o ley", "Life and tenure": "vida y mandato",
  };

  const METHOD = [
    [["Which speeches", "Qué discursos"],
     ["85 addresses, from 1936 to 2026. The 1936–38 texts come from Franco’s side of the Civil War. The series then covers his dictatorship and the reigns of Juan Carlos I and Felipe VI. Most were given on Christmas Eve, the rest at New Year. The speakers delivered them; who wrote them is a separate question.",
      "85 mensajes, de 1936 a 2026. Los textos de 1936–38 proceden del bando de Franco en la Guerra Civil. La serie sigue con su dictadura y con los reinados de Juan Carlos I y Felipe VI. La mayoría son de Nochebuena; el resto, de fin de año o Año Nuevo. Ellos los pronunciaron; quién los escribió es otra cuestión."]],
    [["What is missing", "Qué falta"],
     ["There are no texts for 1940–45, and those years are left out of every calculation, never counted as zero. The first address I could verify is a New Year’s Eve radio message from 1936. The opening of the 1947 text is provisional, and two speeches from 1970–71 share passages. The series ends with 2026.",
      "No hay textos de 1940–45, y esos años quedan fuera de todos los cálculos: nunca cuentan como cero. El primer mensaje que he podido verificar es uno de radio, de la Nochevieja de 1936. El comienzo del texto de 1947 es provisional, y dos discursos de 1970–71 comparten pasajes. La serie termina en 2026."]],
    [["Why only passages", "Por qué solo pasajes"],
     ["The analysis read every speech in full, but this page shows only the passages it quotes and the last 60 words of each. The full texts belong to others, so each speech links to the place where it can be read whole.",
      "El análisis leyó cada discurso entero, pero esta página solo muestra los pasajes que cita y las últimas 60 palabras de cada uno. Los textos completos son de otros, así que cada discurso enlaza al lugar donde puede leerse entero."]],
    [["How words are counted", "Cómo se cuentan las palabras"],
     ["Whole words, ignoring capitals and keeping accents, in the full text of every speech. Of the phrases, only the suggested ones are counted. The rate for a period is all its matches divided by all its words, times 1,000, so a long speech weighs more. The share of speeches weighs each one the same. The counts of “Dios” quoted in the text include two spellings with a stray accent, “Díos”.",
      "Palabras enteras, sin distinguir mayúsculas y respetando las tildes, en el texto completo de cada discurso. De las expresiones, solo se cuentan las sugeridas. La tasa de un periodo son todas sus coincidencias entre todas sus palabras, por 1.000, así que un discurso largo pesa más. El porcentaje de discursos da a cada uno el mismo peso. Los recuentos de «Dios» que cita el texto incluyen dos grafías con una tilde de más, «Díos»."]],
    [["What counts as a prayer", "Qué cuenta como oración"],
     ["In each final 60-word passage, asking for divine help, intercession, prayers or a blessing. A thank-you or a religious reference without a request does not count. The other rows mark the salute “Arriba España”, the word “extranjeros” (foreigners), and Christmas wishes in Basque, Catalan and Galician together.",
      "En las últimas 60 palabras de cada discurso, pedir ayuda divina, intercesión, oraciones o una bendición. Dar gracias o citar la religión sin pedir nada no cuenta. Las otras filas marcan el saludo «Arriba España», la palabra «extranjeros» y la felicitación conjunta en euskera, catalán y gallego."]],
    [["What is interpretation", "Qué es interpretación"],
     ["I read 136 uses of “Dios”, 117 of “fe” and 40 forms of “proteger” one by one and labelled each. The labels are one reading, and some uses stay ambiguous. The comparisons of belonging use selected quotations. The speeches alone cannot establish anyone’s personal faith, or how audiences reacted.",
      "He leído uno a uno 136 usos de «Dios», 117 de «fe» y 40 formas de «proteger», y he etiquetado cada uno. Las etiquetas son una lectura, y algunos usos siguen siendo ambiguos. Las comparaciones sobre pertenencia usan citas escogidas. Los discursos por sí solos no prueban la fe de nadie ni cómo reaccionó el público."]],
    [["What the charts cannot say", "Qué no dicen los gráficos"],
     ["They show words changing over time. They cannot separate the effect of a speaker from that of a political system or the events of a year.",
      "Muestran cómo cambian las palabras con el tiempo. No pueden separar el efecto de quien habla del de un sistema político o de lo que pasó ese año."]],
    [["Sources", "Fuentes"],
     ["Diario de Burgos for 1936; Elena Álvarez-Mellado’s compilation for 1937–2021; EpData for 2022–25; the EFE news agency for 2026, matched word for word against the text in El Debate. Dates and titles of the royal messages checked against the Casa Real’s records. Editorial headings and repeated pull quotes were removed. Each speech links to its source, and 54 to a recording, not checked word for word against the text.",
      "Diario de Burgos para 1936; la recopilación de Elena Álvarez-Mellado para 1937–2021; EpData para 2022–25; la agencia EFE para 2026, cotejada palabra por palabra con el texto de El Debate. Las fechas y los títulos de los mensajes de los reyes se han contrastado con los registros de la Casa Real. Se han quitado los titulillos editoriales y los destacados repetidos. Cada discurso enlaza a su fuente, y 54 a una grabación, no cotejada palabra por palabra con el texto."]],
    [["Explicitly Christian words", "Vocabulario expresamente cristiano"], null],
  ];

  /* ── Counting ───────────────────────────────────────────────────── */

  function rx(q) {
    const x = q.trim().normalize("NFC").replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    return x ? new RegExp("(?<![\\p{L}\\p{N}])" + x + "(?![\\p{L}\\p{N}])", "giu") : null;
  }
  // How often each speech uses a word, from the counts made by the build.
  // Any single word is there; of the phrases, only those in `phrases`.
  const plain = (q) => q.trim().normalize("NFC").toLowerCase().replace(/\s+/g, " ");
  const known = (q) => /^[\p{L}\p{N}]*$/u.test(plain(q)) || phrases.includes(plain(q));
  function tally(q) {
    const per = new Array(S.length).fill(0), list = Object.hasOwn(uses, plain(q)) ? uses[plain(q)] : [];
    for (let i = 0; i < list.length; i += 2) per[list[i]] = list[i + 1];
    return per;
  }
  const speeches = (n) => T(n === 1 ? "1 speech" : `${SPL.num(n, 0)} speeches`, n === 1 ? "1 discurso" : `${SPL.num(n, 0)} discursos`);
  const of = (a, b) => T(`${a} of ${b} speeches`, `${a} de ${b} discursos`);
  const quoted = (w) => T(`“${w}”`, `«${w}»`);

  /* ── Small shared pieces ────────────────────────────────────────── */

  function choices(id, items, on, pick) {
    $(id).innerHTML = items.map((x, i) => `<button type="button" data-i="${i}" aria-pressed="${i === on}">${x}</button>`).join("");
    $(id).onclick = (e) => {
      const b = e.target.closest("[data-i]");
      if (b) pick(+b.dataset.i);
    };
  }
  const press = (id, on) => $(id).querySelectorAll("[data-i]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.i === on));

  function quotes(list) {
    return list.map(([y, q, en, es]) => {
      const note = SPL.es ? es : en;
      return `<button type="button" class="q s${who(y)}" data-y="${y}" data-q="${esc(q)}" title="${T("See it in context", "Verla en su contexto")}"><b>${y}</b><span><q lang="es">${esc(q)}</q>${
        SPL.es ? "" : `<span>“${esc(EN[q])}”</span>`}${note ? `<small>${esc(note)}</small>` : ""}</span></button>`;
    }).join("");
  }

  function ruler(host, a, b) {
    const want = innerWidth < 700 ? 4 : 9;
    const span = b - a, step = [1, 2, 5, 10, 20, 25].find((s) => span / s <= want) || 25;
    const ys = [a];
    for (let y = Math.ceil((a + 1) / step) * step; y < b; y += step) if (y - a >= step * 0.6 && b - y >= step * 0.6) ys.push(y);
    ys.push(b);
    host.innerHTML = ys.map((y, i) => `<span style="left:${i === 0 ? 0 : i === ys.length - 1 ? 100 : (100 * (y - a + 0.5)) / (span + 1)}%">${y}</span>`).join("");
  }

  // One button per year with a speech; an empty slot where there is none.
  function yearBar(host, a, b, draw, pick) {
    let html = "";
    for (let y = a; y <= b; y++) {
      const t = byYear.get(y), x = draw(t, y);
      html += (x.before || "") + (t ? `<button type="button" class="${x.cls || ""}" data-year="${y}" tabindex="-1" title="${esc(x.label)}" aria-label="${esc(x.label)}">${x.inner}</button>`
        : `<span class="none ${x.cls || ""}" title="${y} · ${T("No transcript", "Sin transcripción")}">${x.inner}</span>`);
    }
    host.innerHTML = html;
    host.onclick = (e) => {
      const el = e.target.closest("[data-year]");
      if (el) pick(+el.dataset.year, el);
    };
    host.onkeydown = (e) => {
      const list = [...host.querySelectorAll("button")], i = list.indexOf(document.activeElement);
      const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key];
      if (i < 0 || to === undefined) return;
      e.preventDefault();
      if (list[to]) { pick(+list[to].dataset.year); list[to].focus({ preventScroll: true }); }
    };
  }
  function mark(host, year) {
    host.querySelectorAll("button").forEach((b) => {
      const on = +b.dataset.year === year;
      b.setAttribute("aria-pressed", on);
      b.tabIndex = on ? 0 : -1;
    });
  }

  // Open each word of the title as wide as its colour field allows.
  const narrow = () => innerWidth <= 900;
  function fit(el, room, widest) {
    el.style.fontSize = "";
    let lo = 50, hi = widest;
    const wide = (s) => { el.style.fontStretch = s + "%"; return el.getBoundingClientRect().width; };
    if (wide(hi) <= room) return;
    for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; if (wide(mid) > room) hi = mid; else lo = mid; }
    if (wide(lo) > room) el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * room / wide(50)) * 0.99 + "px";
  }
  function fitTitle() {
    const w = $("title").clientWidth, spans = [...$("title").children], pad = narrow() ? 18 : 40, u = (w - 2 * pad) / 91;
    if (narrow()) {
      const room = w - 36, tail = spans[2].textContent ? 0.5 : 1;
      fit(spans[0], room, 150); fit(spans[1], room * (tail === 1 ? 1 : 0.36), 150); fit(spans[2], room * tail * 0.96, 150);
    } else {
      fit(spans[0], pad + 39 * u - 10, 150); fit(spans[1], 39 * u - 14, 150); fit(spans[2], 13 * u + pad - 24, 100);
    }
    const y = $("sa-year");
    fit(y, y.parentElement.clientWidth, 150);
  }

  /* ── The dial ───────────────────────────────────────────────────── */

  function drawDial() {
    choices("sa-dialwords", DIAL.map((d) => `<span lang="es">${d.w}</span>`), state.dial, (i) => { state.dial = i; drawDial(); });
    const d = DIAL[state.dial], per = tally(d.w);
    if (d.w === "Dios") tally("Díos").forEach((n, i) => { per[i] += n; });
    const sums = NAMES.map((n) => S.reduce((k, s, i) => k + (s.speaker === n ? per[i] : 0), 0));
    const small = narrow();
    yearBar($("sa-cols"), FIRST, LAST, (t, y) => {
      const n = t ? per[S.indexOf(t)] : 0, ten = y % 10 === 0;
      return {
        cls: "fjk"[who(y)] + (ten ? " ten" : ""),
        before: small && [1936, 1975, 2014].includes(y) ? `<div class="era ${"fjk"[who(y)]}"><span>${NAMES[who(y)]} ${SPANS[who(y)]}</span><b>${sums[who(y)]}</b></div>` : "",
        inner: (n ? `<span class="w" lang="es">${Array(n).fill(d.w).join(" ")}</span>` : "") + (ten ? `<em>${y}</em>` : ""),
        label: t ? `${y} · ${t.speaker} · ${d.w}: ${n}` : "",
      };
    }, (y) => {
      if (small && y === state.year) $("farewell").scrollIntoView();
      tune(y);
    });
    $("sa-headline").className = "headline " + d.side;
    $("sa-headline").textContent = P(d.h);
    $("sa-counts").innerHTML = sums.map((n, i) => `<div>${n}<small>${n ? T("mentions", "menciones") : T("Not one", "Ni una")}</small></div>`).join("");
    mark($("sa-cols"), state.year);
  }

  // Where the whole text can be read: the Casa Real for the kings.
  const full = (t) => (/casareal\.es/.test(t.source_url)
    ? T("Read the full speech at the Casa Real", "Leer el discurso completo en la Casa Real")
    : T("Read the full speech at its source", "Leer el discurso completo en su fuente"));
  const contains = (t) => FLAGS.filter((_, i) => t.flags[i]).map(P).join(" · ") || T("None of the four", "Ninguno de los cuatro");

  // Tuning moves the needle, the dark band and the farewell chart together.
  function tune(year) {
    const t = byYear.get(year), i = S.indexOf(t), find = FLAG_RX.filter((_, k) => t.flags[k]);
    state.year = year;
    $("sa-needle").style.setProperty("--at", year - FIRST);
    $("sa-year").textContent = year;
    fit($("sa-year"), $("sa-year").parentElement.clientWidth, 150);
    const text = esc(t.ending), lit = find.length ? text.replace(new RegExp("(?<!\\p{L})(?:" + find.join("|") + ")(?!\\p{L})", "giu"), "<mark>$&</mark>") : text;
    const step = (d, label) => `<button type="button" class="sq" data-step="${d}" aria-label="${label}"${S[i + d] ? "" : " disabled"}>${icon(d < 0 ? LEFT : RIGHT, 18)}</button>`;
    const had = document.activeElement && document.activeElement.dataset.step;
    $("sa-closing").innerHTML = `<p class="who">${esc(t.speaker)} <span>· ${T("how the speech ends", "así acaba el discurso")}</span></p>
      <blockquote lang="es">… ${lit}</blockquote>
      <div class="moves">${step(-1, T("Previous speech", "Discurso anterior"))}<select id="sa-pick-end" aria-label="${T("Year", "Año")}">${S.map((x) => `<option${x === t ? " selected" : ""}>${x.year}</option>`).join("")}</select>${step(1, T("Next speech", "Discurso siguiente"))}<button type="button" class="go" data-y="${year}" data-q="">${T("Open this speech", "Abrir este discurso")}</button></div>`;
    $("sa-pick-end").onchange = (e) => tune(+e.target.value);
    if (had) { const b = $("sa-closing").querySelector(`[data-step="${had}"]`); if (b) b.focus({ preventScroll: true }); }
    mark($("sa-cols"), year);
    if ($("sa-bands")) mark($("sa-bands"), year);
  }

  function drawEndings() {
    $("sa-score").innerHTML = `<div class="lines">${FLAGS.map((f, i) => `<div>${esc(P(f))}<span>${S.filter((s) => s.flags[i]).length}<small> ${T("of 85 speeches", "de 85 discursos")}</small></span></div>`).join("")}</div>
      <div class="bars4" id="sa-bands" role="group" aria-label="${T("Farewells, year by year", "Despedidas, año a año")}"></div><div class="ruler" id="sa-end-axis"></div>`;
    yearBar($("sa-bands"), FIRST, LAST, (t) => ({
      inner: FLAGS.map((_, k) => `<i${t && t.flags[k] ? ' class="on"' : ""}></i>`).join(""),
      label: t ? `${t.year} · ${t.speaker} · ${contains(t)}` : "",
    }), tune);
    ruler($("sa-end-axis"), FIRST, LAST);
    const go = (y, q) => `<button type="button" class="link" data-y="${y}" data-q="${q}">${y}</button>`;
    $("sa-three").innerHTML = [
      [T("Prayer and allegiance", "Oración y adhesión"),
       T("32 of Franco’s 33 speeches close with the political salute “¡Arriba España!”. In 18 of them the farewell also contains an appeal to God.", "32 de los 33 discursos de Franco terminan con el saludo político «¡Arriba España!». En 18, la despedida contiene además una petición religiosa.")],
      [T("Three different endings", "Tres finales distintos"),
       T(`The closing prayer ends in ${go(1996, "pido a Dios")}. God is last named in ${go(2000, "Dios")}. Explicitly Christian words stop in ${go(2001, "cristianos")} and return only in ${go(2026, "Papa")}, when Felipe VI quotes the Pope.`, `La oración de despedida termina en ${go(1996, "pido a Dios")}. A Dios se le nombra por última vez en ${go(2000, "Dios")}. El vocabulario expresamente cristiano se corta en ${go(2001, "cristianos")} y solo vuelve en ${go(2026, "Papa")}, cuando Felipe VI cita al papa.`)],
      [T("A wider greeting", "Un saludo más amplio"),
       T("From 2002 to 2010 every farewell names foreign residents. All 13 Felipe VI speeches add Christmas wishes in Basque, Catalan and Galician.", "De 2002 a 2010 todas las despedidas nombran a los extranjeros. Los 13 discursos de Felipe VI añaden la felicitación en euskera, catalán y gallego.")],
    ].map(([h, p]) => `<div><h3>${h}</h3><p>${p}</p></div>`).join("");
  }

  /* ── Meanings and belonging ─────────────────────────────────────── */

  function drawThemes() {
    const dios = tally("Dios"), stray = tally("Díos");
    $("sa-god").innerHTML = NAMES.map((n) => {
      const mine = S.map((s, i) => [s, dios[i] + stray[i]]).filter(([s]) => s.speaker === n), k = mine.filter((x) => x[1]).length;
      return `<div><b>${SPL.pct((100 * k) / mine.length, 0)}</b>${T(`${k} of ${n.replace("Francisco ", "")}’s ${mine.length} speeches name God`, `${k} de los ${mine.length} discursos de ${n.replace("Francisco ", "")} nombran a Dios`)}</div>`;
    }).join("");
    choices("sa-themes", THEMES.map((x) => esc(P(x.k))), state.theme, showTheme);
    showTheme(state.theme);
  }
  function showTheme(i) {
    state.theme = i;
    press("sa-themes", i);
    const t = THEMES[i];
    $("sa-story").innerHTML = `<div><h3>${esc(P(t.h))}</h3><p>${esc(P(t.p))}</p></div><div>${quotes(t.q)}</div>`;
  }

  function drawQuestions() {
    choices("sa-questions", QUESTIONS.map((x) => esc(P(x.k))), state.question, showQuestion);
    showQuestion(state.question);
  }
  function showQuestion(i) {
    state.question = i;
    press("sa-questions", i);
    const x = QUESTIONS[i];
    $("sa-reading").innerHTML = `<div class="intro"><h3>${esc(P(x.h))}</h3><p>${esc(P(x.p))}</p></div><div class="voices">${x.v.map(([read, q], k) =>
      `<div class="voice"><h4>${NAMES[k]}</h4><p>${esc(P(read))}</p>${quotes(q)}</div>`).join("")}</div>`;
  }

  /* ── Two words, year by year ────────────────────────────────────── */

  let rows = [];
  const terms = () => [state.first.trim(), state.second.trim()];
  function stat(g, j, m) {
    const hits = g.reduce((n, d) => n + d.v[j], 0);
    if (m === 1) return hits;
    if (m === 2) return (100 * g.filter((d) => d.v[j]).length) / g.length;
    return (1000 * hits) / g.reduce((n, d) => n + d.t.words, 0);
  }
  const fmt = (v, m) => (m === 0 ? SPL.num(v, 2) : m === 1 ? SPL.num(v, 0) : SPL.pct(v, 0));

  const one = (d, j) => (state.mode === 2 ? (d.v[j] ? T("yes", "sí") : "no") : fmt(stat([d], j, state.mode), state.mode));

  // The two inputs are set in display type, so a long phrase narrows.
  function sizeInputs() {
    ["sa-first", "sa-second"].forEach((id) => {
      const n = $(id).value.length;
      $(id).style.fontStretch = (n < 8 ? 140 : n < 11 ? 105 : n < 14 ? 80 : 55) + "%";
    });
  }

  function drawWords() {
    choices("sa-presets", PAIRS.map((x) => esc(P(x.k))), -1, (i) => {
      [state.first, state.second] = PAIRS[i].w;
      $("sa-first").value = state.first; $("sa-second").value = state.second;
      compare();
    });
    $("sa-first").value = state.first; $("sa-second").value = state.second;
    $("sa-mode").innerHTML = MODES.map((x, i) => `<option value="${i}">${P(x)}</option>`).join("");
    $("sa-period").innerHTML = [T("All three", "Los tres"), ...NAMES].map((x, i) => `<option value="${i}">${x}</option>`).join("");
    $("sa-mode").value = state.mode; $("sa-period").value = state.period;
    compare();
  }

  function compare() {
    const w = terms(), m = state.mode, p = state.period, per = w.map(tally), missing = w.find((q) => !known(q));
    const preset = PAIRS.findIndex((x) => x.w[0] === w[0] && x.w[1] === w[1]);
    sizeInputs();
    press("sa-presets", preset);
    rows = S.map((t, i) => ({ t, v: per.map((x) => x[i]) }));
    const g = p ? rows.filter((d) => d.t.speaker === NAMES[p - 1]) : rows;
    const a = g[0].t.year, b = g[g.length - 1].t.year;
    const max = Math.max(...g.flatMap((d) => [stat([d], 0, m), stat([d], 1, m)]));
    const top = m === 2 ? 100 : max > 10 ? Math.ceil(max / 10) * 10 : Math.max(2, Math.ceil(max / 2) * 2);

    $("sa-pairnote").textContent = !w.some(Boolean) ? T("Type at least one Spanish word or phrase.", "Escribe al menos una palabra o expresión.")
      : missing ? T(`Any single word can be counted, but only these phrases: ${phrases.map(quoted).join(", ")}.`, `Se puede contar cualquier palabra suelta, pero solo estas expresiones: ${phrases.map(quoted).join(", ")}.`)
      : !max ? T("No matches in this period. Check the accents or choose another period.", "Sin coincidencias en este periodo. Revisa las tildes o elige otro periodo.")
      : preset >= 0 ? P(PAIRS[preset].p)
      : T("The chart counts whole Spanish words in the full speeches. Choose a year, then open a word to see which speeches use it.", "El gráfico cuenta palabras enteras en los discursos completos. Elige un año y abre una palabra para ver qué discursos la usan.");
    $("sa-y").innerHTML = (m === 2 ? [T("Yes", "Sí"), "", T("Yes", "Sí")] : [SPL.num(top, 0), "", SPL.num(top, 0)]).map((x) => `<span>${x}</span>`).join("") + w.map((q, k) => `<em class="${"ab"[k]}" lang="es">${esc(q)}</em>`).join("");
    yearBar($("sa-plot"), a, b, (t) => {
      if (!t) return { inner: "" };
      const d = rows[S.indexOf(t)];
      return { inner: w.map((_, j) => `<i style="--h:${stat([d], j, m) / top}"></i>`).join(""),
        label: `${t.year} · ` + w.map((q, j) => (q ? `${q}: ${one(d, j)}` : "")).filter(Boolean).join(" · ") };
    }, focusYear);
    ruler($("sa-trend-axis"), a, b);
    $("sa-pick-trend").innerHTML = g.map((d) => `<option>${d.t.year}</option>`).join("");
    const keep = g.find((d) => d.t.year === state.trend && d.v.some(Boolean)) || g.find((d) => d.v.some(Boolean)) || g[0];
    focusYear(keep.t.year);

    const half = Math.floor(g.length / 2);
    const groups = p ? [g, g.slice(0, half), g.slice(half)] : [rows, ...NAMES.map((n) => rows.filter((d) => d.t.speaker === n))];
    const wide = Math.max(1e-9, ...groups.flatMap((x) => [stat(x, 0, m), stat(x, 1, m)]));
    $("sa-rates").innerHTML = groups.map((x, i) => `<div><h3>${p ? `${x[0].t.year}–${x[x.length - 1].t.year}` : i ? NAMES[i - 1] : T("All three", "Los tres")}<small>${speeches(x.length)}</small></h3>${w.map((q, j) => (q ? `<div class="r v${"ab"[j]}"><b>${fmt(stat(x, j, m), m)}</b><i style="width:${(100 * stat(x, j, m)) / wide}%"></i><span><span lang="es" style="display:inline;font-weight:800">${esc(q)}</span>, ${of(x.filter((d) => d.v[j]).length, x.length)}</span></div>` : "")).join("")}</div>`).join("");
    $("sa-words-source").textContent = P(MODES[m]) + ", " + `${a}–${b}. ` + [
      T("Rates divide all the matches in a period by all its words.", "Las tasas dividen todas las coincidencias de un periodo entre todas sus palabras."),
      T("Totals count every occurrence.", "Los totales cuentan todas las apariciones."),
      T("Percentages are the share of speeches with at least one match.", "Los porcentajes son los discursos con al menos una coincidencia."),
    ][m] + (p ? T(" The two halves split the available speeches as evenly as possible.", " Las dos mitades reparten los discursos disponibles lo más por igual posible.") : "") + T(" Searches ignore capitals and keep accents. The striped years, 1940–45, have no transcript.", " Las búsquedas no distinguen mayúsculas y respetan las tildes. Los años rayados, 1940–45, no tienen transcripción.");
  }

  function focusYear(y) {
    state.trend = y;
    const d = rows.find((x) => x.t.year === y);
    $("sa-pick-trend").value = y;
    mark($("sa-plot"), y);
    $("sa-focus").innerHTML = `<button type="button" class="link" data-y="${y}" data-q="">${esc(d.t.speaker)}</button>` + terms().map((q, j) => (!q ? "" :
      `<span class="v${"ab"[j]}">${d.v[j] ? `<button type="button" class="link" lang="es" data-y="${y}" data-q="${esc(q)}">${esc(q)}</button>` : `<span lang="es">${esc(q)}</span>`} <b>${one(d, j)}</b></span>`)).join("");
  }

  function drawMethod() {
    $("sa-method").innerHTML = METHOD.map(([k, v]) => `<div><dt>${esc(P(k))}</dt><dd>${v ? esc(P(v)) :
      `<span lang="es">${esc(explicit.join(", "))}</span>. ${T("Ambiguous words such as “fe” are left out.", "Quedan fuera las palabras ambiguas, como «fe».")}`}</dd></div>`).join("");
  }

  /* ── The speeches ───────────────────────────────────────────────── */

  let found = [], lit = "";      // lit: the quotation that opened the reader

  function drawLibrary() {
    const p = Math.max(0, $("sa-person").selectedIndex);
    $("sa-person").innerHTML = [T("All three", "Los tres"), ...NAMES].map((x) => `<option>${x}</option>`).join("");
    $("sa-person").selectedIndex = p;
    $("sa-query").placeholder = T("Search a Spanish word", "Buscar una palabra");
    $("sa-query").setAttribute("aria-label", $("sa-query").placeholder);
    if ($("sa-dialog").open) refresh();
  }

  // A word opens as a search; a quotation opens lit in its own passage.
  function openText(y, q, word) {
    state.read = y;
    lit = word ? "" : q || "";
    $("sa-person").selectedIndex = 0;
    $("sa-query").value = word ? q : "";
    if (!$("sa-dialog").open) $("sa-dialog").showModal();
    refresh();
    $("sa-close").focus({ preventScroll: true });
  }

  function refresh() {
    const p = $("sa-person").selectedIndex, q = $("sa-query").value.trim(), per = tally(q);
    found = S.map((t, i) => ({ t, n: per[i] })).filter((d) => (!p || d.t.speaker === NAMES[p - 1]) && (!q || d.n));
    const total = found.reduce((n, d) => n + d.n, 0);
    $("sa-found").textContent = q ? T(`${SPL.num(total, 0)} ${total === 1 ? "use" : "uses"} in ${speeches(found.length)}`, `${SPL.num(total, 0)} ${total === 1 ? "uso" : "usos"} en ${speeches(found.length)}`) : speeches(found.length);
    $("sa-list").innerHTML = found.map(({ t, n }) => `<button type="button" data-read="${t.year}"><b>${t.year}</b>${t.speaker}${n ? `<span>${n}</span>` : ""}</button>`).join("");
    $("sa-jump").innerHTML = found.map(({ t, n }) => `<option value="${t.year}">${t.year}${n ? ` (${n})` : ""}</option>`).join("");
    if (!found.length) {
      $("sa-rbar").innerHTML = "";
      $("sa-text").textContent = known(q) ? T("No speech uses this word. Check the accents or choose another speaker.", "Ningún discurso usa esta palabra. Revisa las tildes o elige otra voz.")
        : T(`Search one word at a time, or one of these phrases: ${phrases.map(quoted).join(", ")}.`, `Busca una sola palabra, o una de estas expresiones: ${phrases.map(quoted).join(", ")}.`);
      return;
    }
    if (!found.some((d) => d.t.year === state.read)) state.read = found[0].t.year;
    read(state.read);
  }

  function read(y) {
    if (y !== state.read) lit = "";
    state.read = y;
    const { t, n } = found.find((d) => d.t.year === y), q = $("sa-query").value.trim(), r = rx(q || lit);
    $("sa-jump").value = y;
    $("sa-list").querySelectorAll("button").forEach((b) => {
      const on = +b.dataset.read === y;
      b.setAttribute("aria-pressed", on);
      if (on) {
        const l = $("sa-list");
        if (b.offsetTop < l.scrollTop || b.offsetTop + b.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = b.offsetTop - l.clientHeight / 2;
      }
    });
    const show = (x) => (r ? esc(x).replace(rx(esc(q || lit)), "<mark>$&</mark>") : esc(x));
    const ui = SPL.es ? "es" : "en";
    $("sa-text").innerHTML = `<div>${t.passages.length ? `<h4 lang="${ui}">${T("Quoted in this reading", "Citado en esta lectura")}</h4>${t.passages.map((x) => `<p>${show(x)}</p>`).join("")}` : ""}
      <h4 lang="${ui}">${T("The last 60 words", "Las últimas 60 palabras")}</h4><p>… ${show(t.ending)}</p></div>`;

    const link = (label, url) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
    const meta = [T(t.occasion, OCCASION[t.occasion]), T(`${SPL.num(t.words, 0)} words in full`, `${SPL.num(t.words, 0)} palabras en total`)];
    meta.push(T("Text read: ", "Texto leído: ") + link(t.source, t.transcript_url));
    if (t.recording) meta.push(link(T("Recording", "Grabación"), t.recording));
    $("sa-rbar").innerHTML = `<h3>${t.year} · ${esc(t.speaker)}</h3><div>${meta.join(" · ")}</div><div class="row"><a class="link" target="_blank" rel="noopener noreferrer" href="${esc(t.source_url)}">${full(t)}</a>${
      q ? `<button type="button" class="link" id="sa-clear">${T("Clear the search", "Borrar la búsqueda")}</button>` : ""}</div>${q ? `<div>${esc(inFull(y, q, n))}</div>` : ""}`;
    if (q) $("sa-clear").onclick = () => { $("sa-query").value = ""; refresh(); };

    const mark = $("sa-text").querySelector("mark"), box = $("sa-text");
    box.scrollTop = 0;
    if (!mark) return;
    if (lit) mark.classList.add("current");
    box.scrollTop = mark.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2;
  }

  // The count is of the whole speech, so say what the passages leave out.
  // «Dios», «fe» and the forms of «proteger» were labelled one by one.
  function inFull(y, q, n) {
    const seen = $("sa-text").querySelectorAll("mark").length;
    const uses = T(`${n} ${n === 1 ? "use" : "uses"} in the full speech, ${seen} in these passages.`, `${n} ${n === 1 ? "uso" : "usos"} en el discurso completo, ${seen} en estos pasajes.`);
    const codes = notes.filter((x) => x[0] === y && x[1].toLowerCase() === plain(q));
    if (codes.length !== n) return uses;
    const kinds = new Map();
    codes.forEach((x) => kinds.set(x[2], (kinds.get(x[2]) || 0) + 1));
    const name = (k) => (SPL.es ? LABELS[k] : k.toLowerCase().replace("god", "God").replace("lord", "Lord"));
    return `${uses} ${T("How I read them: ", "Cómo los leo: ")}${[...kinds].map(([k, c]) => `${name(k)} (${c})`).join(", ")}.`;
  }

  /* ── Wiring ─────────────────────────────────────────────────────── */

  function drawAll() {
    drawDial(); drawEndings(); tune(state.year); drawThemes(); drawWords(); drawQuestions(); drawMethod(); drawLibrary(); fitTitle();
  }

  function wire() {
    $("sa-close").innerHTML = icon(CLOSE, 22);
    document.addEventListener("click", (e) => {
      const q = e.target.closest("[data-y]");
      if (q) return openText(+q.dataset.y, q.dataset.q, !!q.closest("#sa-focus"));
      const s = e.target.closest("[data-step]");
      if (s) tune(S[S.indexOf(byYear.get(state.year)) + +s.dataset.step].year);
    });
    $("sa-archive").onclick = () => openText(state.year);
    let wait;
    [["sa-first", "first"], ["sa-second", "second"]].forEach(([id, k]) => {
      $(id).oninput = (e) => { state[k] = e.target.value; clearTimeout(wait); wait = setTimeout(compare, 160); };
    });
    $("sa-mode").onchange = (e) => { state.mode = +e.target.value; compare(); };
    $("sa-period").onchange = (e) => { state.period = +e.target.value; compare(); };
    $("sa-pick-trend").onchange = (e) => focusYear(+e.target.value);
    $("sa-query").oninput = () => { lit = ""; refresh(); };
    $("sa-person").onchange = () => refresh();
    $("sa-jump").onchange = (e) => read(+e.target.value);
    $("sa-list").onclick = (e) => { const b = e.target.closest("[data-read]"); if (b) read(+b.dataset.read); };
    $("sa-close").onclick = () => $("sa-dialog").close();
    $("sa-dialog").onclick = (e) => { if (e.target === $("sa-dialog")) $("sa-dialog").close(); };
    let was = narrow(), width = innerWidth;
    addEventListener("resize", () => {
      if (innerWidth === width) return;
      width = innerWidth;
      if (was !== narrow()) { was = narrow(); drawDial(); }
      fitTitle();
    }, { passive: true });
    if (document.fonts) document.fonts.ready.then(fitTitle);
    const links = [...$("sa-bar").querySelectorAll("a")], secs = links.map((a) => document.querySelector(a.hash));
    const where = () => {
      const i = secs.filter((s) => s.getBoundingClientRect().top < innerHeight * 0.4).length - 1;
      links.forEach((a, k) => a.classList.toggle("on", k === i));
    };
    addEventListener("scroll", where, { passive: true });
    where();
  }

  fetch("../data/spain/spain-on-air.json")
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => {
      S = d.speeches; notes = d.readings; explicit = d.explicit; uses = d.uses; phrases = d.phrases;
      byYear = new Map(S.map((t) => [t.year, t]));
      wire(); drawAll();
      SPL.on(drawAll);
    })
    .catch((err) => {
      console.error("spain-on-air:", err);
      $("farewell").insertAdjacentHTML("beforebegin", `<p class="fail">${T("This page could not load its speeches", "Esta página no ha podido cargar los discursos")} (<code>data/spain/spain-on-air.json</code>).</p>`);
    });
})();
