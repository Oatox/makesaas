/*
 * The characters of the fake onboardings (marketing tools to film): a famous voice who yells at the
 * visitor what to do on each screen, beside the onboarding (voice.js). Their audio is made from this
 * file by `bun run voices` (script/marketing-voices.ts, Fish Audio): change a line, run it again,
 * only that line is generated again.
 *
 * - `voice`: the Fish Audio voice (its id in fish.audio's library, https://fish.audio/m/<id>).
 * - `photo`: a square picture of his face in this folder, or none: a cartoon face talks instead.
 * - `jaw`: where his mouth is on that photo, in fractions of its side: `x` and `y` the line between
 *   his lips, `width` his jaw's at that line, `chin` its bottom. Below that line, his chin drops with
 *   his voice.
 *   The photos come from Wikimedia Commons, cropped to the face:
 *   - mbappe/photo.jpg: "Kylian Mbappé Russia 2018 (cropped).jpg" by Эдгар Брещанов, CC BY-SA 4.0
 *     (https://commons.wikimedia.org/wiki/File:Kylian_Mbapp%C3%A9_Russia_2018_(cropped).jpg).
 *   - macron/photo.jpg: "Emmanuel Macron portrait (cropped).jpg" by Nebojša Tejić, public domain
 *     (https://commons.wikimedia.org/wiki/File:Emmanuel_Macron_portrait_(cropped).jpg).
 * - `lines`: what they say, by moment. The words in [brackets] tell the voice how to say them (they
 *   are not spoken nor shown). A moment without a line leaves the line before it playing.
 *   The tools say: passions, time, payment, goal, build, live (the first onboarding); goal, payment,
 *   deadline, face, ai, potential, live (the second); passions, goal, find, idea, prompt, builder,
 *   site or site-mk (the marketing variant), videos, views (the third).
 */
window.FO_CAST = [
  {
    id: "mbappe",
    name: "Kylian Mbappé",
    short: "Mbappé",
    voice: "83154314d3d64d56b8a434583a659a91",
    photo: "mbappe/photo.jpg",
    jaw: { x: 0.63, y: 0.755, width: 0.34, chin: 0.93 },
    color: "#1e3a8a",
    lines: {
      passions:
        "[shouting, exasperated] Frère, qu'est-ce que tu fais ? Choisis tes passions ! Clique, clique, on n'a pas quatre-vingt-dix minutes !",
      time: "[impatient] Combien de temps tu peux donner ? Sois honnête. Même une heure par jour, ça suffit. Allez, choisis !",
      payment: "[shouting] Où tu veux recevoir ton argent ? Choisis, vite, l'argent il attend pas, lui !",
      goal: "[shouting, hyped] Monte le curseur ! Plus haut ! Encore ! Tu vises la lucarne ou le poteau ?",
      build: "[excited] Regarde bien. Là, je te crée ton site. Toi, tu touches à rien.",
      live: "[ecstatic, shouting] Et c'est le but ! Ton site est en ligne, frère ! Ça, c'est une frappe !",
      deadline: "[impatient] Tes premières ventes, c'est pour quand ? Moi je dis aujourd'hui. Choisis, vite !",
      face: "[amused, then firm] Pas besoin de montrer ta tête. Moi, on me voit assez pour nous deux. Réponds !",
      ai: "[shouting, exasperated] L'IA fait tout à ta place, et tu hésites ? Clique sur oui, frère !",
      potential: "[surprised, then laughing] Attends… C'est ça ton potentiel ? Mais qu'est-ce que tu attends pour t'y mettre ?",
      find: "[focused, quick] Bouge pas, je te trouve ton idée.",
      idea: "[excited, shouting] Elle est là, ton idée ! Franchement, même moi j'y aurais pas pensé. Clique !",
      prompt: "[commanding] Copie le prompt, ouvre Claude. C'est tout. Même un défenseur central y arriverait.",
      builder: "[impatient] Colle, envoie, et laisse Claude bosser. Toi, tu regardes, comme sur le banc.",
      site: "[hyped, shouting] Regarde ça ! Ton site est en ligne, et les paiements tombent ! Ça, c'est une finale !",
      "site-mk": "[hyped] Ton site est en ligne. Maintenant, clique sur Lancer mon marketing : on va remplir le stade !",
      videos: "[commanding] Je te fais tes vidéos TikTok. Toi, tu publies. C'est tout ce que je te demande.",
      views: "[ecstatic, shouting] Regarde les vues ! Ça part en lucarne ! Je te l'avais dit, frère !",
    },
  },
  {
    id: "macron",
    name: "Emmanuel Macron",
    short: "Macron",
    voice: "da31468f7d0248838545b75fdfe6ffd1",
    photo: "macron/photo.jpg",
    jaw: { x: 0.51, y: 0.742, width: 0.36, chin: 0.9 },
    color: "#1f2a44",
    lines: {
      passions:
        "[exasperated, raising his voice] Mais enfin ! Choisissez vos passions ! Je ne vais pas traverser la rue pour vous les trouver !",
      time: "[stern] Combien de temps pouvez-vous y consacrer ? Une heure par jour, c'est suffisant. Choisissez.",
      payment: "[firm] Où voulez-vous recevoir votre argent ? Choisissez. Parce que ça va être un pognon de dingue.",
      goal: "[shouting passionately] Montez ce curseur ! Plus haut ! Parce que c'est notre projet !",
      build: "[solemn] Mes chers compatriotes, votre site est en cours de création. Ne touchez à rien.",
      live: "[triumphant] Votre site est en ligne ! La start-up nation, c'est vous !",
      deadline: "[grave, then shouting] Nous sommes en guerre ! Vos premières ventes, c'est pour quand ? Choisissez !",
      face: "[reassuring, then stern] Vous ne voulez pas montrer votre visage ? Très bien. Moi, je m'en charge. Répondez.",
      ai: "[exasperated] L'intelligence artificielle travaille à votre place, et vous hésitez ? Cliquez sur oui, enfin !",
      potential: "[amazed, then indignant] Regardez ce chiffre ! Et vous restiez sur votre canapé ? Vos excuses, c'est de la poudre de perlimpinpin !",
      find: "[calm, focused] Un instant. Je vous trouve une idée.",
      idea: "[proud] Voilà votre idée. Une idée jupitérienne. Cliquez, maintenant !",
      prompt: "[commanding] Copiez le prompt et ouvrez Claude. C'est simple : même un Gaulois réfractaire y arriverait.",
      builder: "[firm] Collez, envoyez, et laissez Claude travailler. Vous, vous regardez.",
      site: "[triumphant] Votre site est en ligne, et les paiements tombent ! Ça, c'est de la croissance !",
      "site-mk": "[firm] Votre site est en ligne. Maintenant, cliquez sur Lancer mon marketing. La France entière doit le voir !",
      videos: "[solemn] Je fais vos vidéos TikTok. Vous, vous publiez. C'est un effort national.",
      views: "[ecstatic] Regardez ces vues ! C'est historique ! Vive la République, et vive votre SaaS !",
    },
  },
];
