"""Pages « Conseils mode » (référencement Google) : une page par sujet, un sommaire, mêmes couleurs que la boutique.
À relancer après chaque changement de texte :  python3 agents/pages_conseils.py
Ces pages restent visibles pendant la page d'attente (elles ne chargent pas attente.js).
"""
import html, json, os

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://discount-live.fr"
TIKTOK = "https://www.tiktok.com/@discountlive.fr"
PUBLIE = "2026-12-29"


def couleurs(*lignes):
    r = ""
    for nom, texte, codes in lignes:
        ronds = "".join(f'<span style="background:{c}"></span>' for c in codes.split())
        r += f'<div class="cc"><div class="cr" aria-hidden="true">{ronds}</div><p><strong>{nom}</strong> : {texte}</p></div>'
    return r


def tableau():
    t = [("XS", 34, "80–84", "62–66", "88–92"), ("S", 36, "84–88", "66–70", "92–96"), ("M", 38, "88–92", "70–74", "96–100"), ("L", 40, "92–96", "74–78", "100–104"),
         ("XL", 42, "96–100", "78–82", "104–108"), ("XXL", 44, "100–104", "82–86", "108–112"), ("3XL", 46, "104–110", "86–92", "112–118"), ("4XL", 48, "110–116", "92–98", "118–124")]
    return ('<div class="cc"><table><caption>Correspondance des tailles femme, mesures en centimètres</caption><thead><tr><th scope="col">Taille</th><th scope="col">FR</th><th scope="col">Poitrine</th><th scope="col">Taille</th><th scope="col">Hanches</th></tr></thead><tbody>'
            + "".join("<tr><th scope='row'>%s</th><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>" % l for l in t) + "</tbody></table></div>")


# (adresse, nom court, titre Google, description Google, grand titre, texte)
PAGES = [
("qui-sommes-nous", "Qui sommes-nous ?", "Mode femme à petits prix en live TikTok | Discount Live",
 "Discount Live, une petite équipe qui aime la mode : vêtements femme à petits prix, montrés et portés en direct sur TikTok, puis envoyés chez vous.",
 "Discount Live : la mode femme à petits prix, en direct", """
<p class="chapo">Une petite équipe qui aime la mode, et qui vous parle vraiment. Les pièces sont choisies avec soin, puis montrées et portées en direct sur TikTok. C'est la même équipe qui prépare ensuite vos colis.</p>
<h2>De jolis vêtements, sans mauvaise surprise</h2>
<p>Une photo ne montre pas tout. On ne sait pas toujours comment une robe tombe, ni si sa couleur est fidèle. En direct, vous voyez le vêtement porté et en mouvement, puis vous décidez.</p>
<h2>Ce que vous trouverez dans la boutique</h2>
<p>Discount-live.fr est une boutique en ligne de prêt-à-porter féminin : robes, tops, pantalons, jupes et vestes. Des tenues pour tous les jours, et d'autres pour les grandes occasions.</p>
<h2>Pourquoi acheter chez Discount Live ?</h2>
<ul><li><strong>Vous voyez avant d'acheter.</strong> Vous posez vos questions en direct, avant de payer.</li><li><strong>Des petits prix.</strong> De jolies pièces, en petites quantités.</li><li><strong>Quelqu'un vous répond.</strong> Une vraie personne répond à vos questions sous 24 h.</li></ul>
<h2>Où suivre les lives ?</h2>
<p>Sur TikTok, le compte est <a href="%(tiktok)s" rel="noopener" target="_blank">@discountlive.fr</a>. Une question sur la boutique ? Écrivez à <a href="mailto:contact@discount-live.fr">contact@discount-live.fr</a>. Pour une commande ou un conseil de taille, écrivez à <a href="mailto:sav@discount-live.fr">sav@discount-live.fr</a>. Si vous n'avez jamais commandé pendant un direct, lisez <a href="/conseils/acheter-vetements-live-tiktok.html">comment acheter en live sur TikTok</a>.</p>"""),

("acheter-vetements-live-tiktok", "Acheter en live sur TikTok", "Acheter des vêtements en live TikTok : le guide",
 "Comment acheter des vêtements femme pendant un live TikTok : code, paiement, livraison, questions à poser et réflexes pour acheter en confiance.",
 "Comment acheter des vêtements en live sur TikTok ?", """
<p class="chapo">Le live shopping, c'est du shopping en direct : une personne porte la pièce devant vous. Vous posez vos questions, et vous réservez si elle vous plaît. Voici comment se passe une commande chez Discount Live.</p>
<h2>Votre commande, étape par étape</h2>
<ol><li>Abonnez-vous à <a href="%(tiktok)s" rel="noopener" target="_blank">@discountlive.fr</a> pour être prévenue du début du live.</li><li>Dans les messages du live, en bas de l'écran, écrivez la pièce, la taille et la couleur souhaitées.</li><li>Vous recevez un code à 3 chiffres, lié à votre pseudo, c'est-à-dire votre nom sur TikTok.</li><li>Sur discount-live.fr, tapez votre pseudo suivi du code, par exemple « @sarah 042 » : la pièce arrive dans votre panier.</li><li>Réglez par carte bancaire. Le colis part sous 24 h, hors dimanches et jours fériés.</li></ol>
<h2>Pourquoi régler sans attendre ?</h2>
<p>La pièce est mise de côté pour vous pendant un temps limité. Sans paiement, elle repart à la vente pour une autre cliente.</p>
<h2>Les bonnes questions à poser pendant le direct</h2>
<ul><li>Quelle taille porte la personne qui essaie, et combien mesure-t-elle ?</li><li>Le tissu s'étire-t-il ? Est-il doublé ou transparent ?</li><li>Pouvez-vous montrer le dos, l'ourlet et la fermeture ?</li></ul>
<h2>Acheter en live en toute confiance</h2>
<ul><li>N'écrivez jamais votre numéro de carte dans un chat ou un message privé.</li><li>Payez uniquement sur le site de la boutique, après avoir vérifié son adresse.</li><li>Méfiez-vous des faux comptes. Le vrai s'écrit @discountlive.fr, sans tiret. Le site s'écrit discount-live.fr, avec un tiret.</li></ul>
<h2>Et sans TikTok ?</h2>
<p>Le live n'est pas obligatoire. Vous pouvez aussi commander directement dans la collection du site.</p>
<h2>Et si la pièce ne va pas ?</h2>
<p>Vous disposez de 14 jours après la réception pour changer d'avis. Les frais de renvoi sont à votre charge, sauf si l'article est abîmé ou envoyé par erreur. Le remboursement est fait au plus tard 14 jours après votre demande, dès réception du colis ou de la preuve de son envoi. Tout est expliqué dans les <a href="/legal.html#livraison-retours">conditions de livraison et de retour</a>.</p>"""),

("bien-s-habiller-pas-cher", "Bien s'habiller pas cher", "Bien s'habiller pas cher : 9 astuces mode femme",
 "Comment être élégante avec un petit budget ? 9 astuces de mode femme pour bien choisir ses vêtements et avoir de l'allure sans se ruiner.",
 "Bien s'habiller pas cher : 9 astuces pour être élégante", """
<p class="chapo">On peut être très élégante avec un petit budget. Une bonne coupe et un vêtement soigné se remarquent bien avant la marque.</p>
<h2>Choisir avec soin</h2>
<ol><li><strong>Partez de ce que vous avez.</strong> Une nouvelle pièce doit s'accorder avec au moins trois vêtements de votre armoire.</li><li><strong>Pensez à votre vraie semaine.</strong> Choisissez pour les journées que vous vivez, pas seulement pour les grandes occasions.</li><li><strong>Misez sur ce que vous portez souvent.</strong> Un beau manteau ou un jean bien coupé se remarque tous les jours.</li></ol>
<h2>Reconnaître une belle pièce</h2>
<ol start="4"><li><strong>Les coutures</strong> sont droites et serrées, sans fils qui pendent.</li><li><strong>Le tissu</strong> a de la tenue et ne laisse pas voir la main au travers, sauf pour un voile.</li><li><strong>Les rayures et les motifs</strong> se rejoignent sur les côtés.</li></ol>
<h2>Soigner les détails</h2>
<ol start="7"><li><strong>Un coup de fer</strong> suffit souvent à transformer une tenue.</li><li><strong>Un ourlet à la bonne longueur</strong> donne tout de suite une allure plus nette.</li><li><strong>Une ceinture, un foulard ou de jolis boutons</strong> donnent du caractère à une pièce simple.</li></ol>
<h2>Et surtout, sentez-vous bien</h2>
<p>Si vous tirez sur votre robe toute la journée, elle n'est pas pour vous, même si elle est magnifique sur le cintre.</p>
<p>Pour savoir quelles pièces acheter en premier, suivez la liste de la <a href="/conseils/garde-robe-ideale-femme.html">garde-robe idéale</a>.</p>"""),

("garde-robe-ideale-femme", "La garde-robe idéale", "Garde-robe idéale femme : 12 basiques à avoir",
 "Les 12 basiques d'une garde-robe femme : hauts, bas, robe, veste et chaussures faciles à associer, avec des idées de tenues pour toute la semaine.",
 "La garde-robe idéale : 12 basiques faciles à associer", """
<p class="chapo">Voici les 12 pièces que l'on ressort toute l'année. Elles vont ensemble, et elles se mélangent facilement avec le reste de votre dressing.</p>
<h2>Quatre hauts</h2>
<ul><li>Un tee-shirt blanc bien coupé.</li><li>Une chemise blanche ou bleu ciel.</li><li>Un pull fin uni.</li><li>Un haut fluide pour sortir.</li></ul>
<h2>Trois bas</h2>
<ul><li>Un jean droit foncé.</li><li>Un pantalon noir, fluide ou à pinces.</li><li>Une jupe midi.</li></ul>
<h2>Une robe et deux vestes</h2>
<ul><li>Une robe noire simple.</li><li>Un blazer.</li><li>Un manteau ou un trench beige, marine ou noir.</li></ul>
<h2>Deux paires de chaussures</h2>
<ul><li>Des baskets blanches.</li><li>Des chaussures habillées dans lesquelles vous marchez vraiment.</li></ul>
<h2>Cinq tenues avec ces 12 pièces</h2>
<ol><li>Tee-shirt blanc, jean, blazer, baskets.</li><li>Chemise, pantalon noir, chaussures habillées.</li><li>Pull fin, jupe midi, baskets.</li><li>Robe noire et blazer posé sur les épaules.</li><li>Haut fluide, jean foncé, chaussures habillées.</li></ol>
<p>En hiver, le manteau se pose sur toutes ces tenues.</p>
<h2>Faire le tri sans regret</h2>
<p>Sortez tout, puis faites trois piles : je porte, je ne porte plus, j'hésite. Rangez la pile « j'hésite » dans un sac fermé. Si vous ne l'avez pas ouvert pendant toute la saison où ces vêtements se portent, vous pouvez donner ou revendre.</p>
<p>Il vous manque une couleur pour relier le tout ? Regardez <a href="/conseils/associer-les-couleurs-vetements.html">quelles couleurs vont ensemble</a>.</p>"""),

("associer-les-couleurs-vetements", "Associer les couleurs", "Associer les couleurs de ses vêtements : guide femme",
 "Quelle couleur porter avec du noir, du marine, du marron, du bordeaux ou du kaki ? Le guide simple et illustré pour associer les couleurs de ses vêtements.",
 "Quelles couleurs porter ensemble ? Le guide simple", """
<p class="chapo">Vous ne savez pas quoi mettre avec votre pantalon kaki ou votre pull bordeaux ? Le tableau plus bas vous répond.</p>
<h2>Pour ne pas se tromper</h2>
<ol><li>Pas plus de trois couleurs à la fois.</li><li>Une base neutre : blanc, écru, beige, gris, marine, marron ou noir.</li><li>Commencez par une seule couleur vive, en vêtement ou en accessoire.</li></ol>
<h2>Que porter avec chaque couleur ?</h2>
<p>Le carré est la couleur de départ. Les ronds sont celles qui l'accompagnent bien.</p>""" + couleurs(
 ("Noir", "blanc, beige, rouge, vert émeraude", "#161616 #ffffff #d9c7ab #b3202c #0f6b4f"),
 ("Bleu marine", "écru, bleu ciel, camel, orange brûlé", "#1c2a4a #f4ecdc #a9c6e3 #c19a6b #c4612f"),
 ("Marron", "écru, bleu ciel, rose poudré, vert olive", "#5a3a28 #f4ecdc #a9c6e3 #e8b7bd #6b7042"),
 ("Bordeaux", "beige, gris, marine, rose poudré", "#6d1f2f #d9c7ab #8c8c8c #1c2a4a #e8b7bd"),
 ("Kaki", "blanc, marine, camel, orange brûlé", "#6b7042 #ffffff #1c2a4a #c19a6b #c4612f"),
 ("Rose poudré", "gris, blanc, bordeaux, marine", "#e8b7bd #8c8c8c #ffffff #6d1f2f #1c2a4a"),
 ("Beige et camel", "blanc, noir, marron, vert sapin", "#c19a6b #ffffff #161616 #5a3a28 #1f4a38")) + """
<h2>Pour aller plus loin</h2>
<ul><li><strong>Ton sur ton :</strong> plusieurs nuances d'une même couleur, comme écru, sable et camel.</li><li><strong>Couleurs voisines :</strong> bleu et vert, ou rose et bordeaux, pour un résultat doux.</li><li><strong>Couleurs opposées :</strong> bleu et orange, rouge et vert. C'est plus osé : portez l'une en grand et l'autre en petite touche.</li></ul>
<h2>Et les imprimés ?</h2>
<p>Un seul motif par tenue suffit. Reprenez l'une de ses couleurs pour le sac ou les chaussures, et l'ensemble s'accorde tout seul.</p>
<h2>Près du visage</h2>
<p>Posez la couleur sous votre menton, à la lumière du jour. Si votre teint paraît plus frais, gardez-la en haut. Sinon, portez-la en bas : pantalon, jupe ou chaussures.</p>"""),

("s-habiller-selon-sa-morphologie", "S'habiller selon sa silhouette", "S'habiller selon sa morphologie : conseils femme",
 "Hanches, épaules, taille, ventre, petite taille : les coupes qui mettent votre silhouette en valeur, avec des conseils simples, du 34 au 48.",
 "S'habiller selon sa morphologie, sans se compliquer la vie", """
<p class="chapo">Vous pouvez tout porter. Ces repères vous aident simplement à mettre en avant ce que vous aimez chez vous.</p>
<h2>Vos hanches sont plus larges que vos épaules</h2>
<p>Attirez l'œil vers le haut avec une couleur claire, un joli col ou des manches travaillées. En bas, préférez une coupe droite ou évasée.</p>
<h2>Vos épaules sont plus larges que vos hanches</h2>
<p>Choisissez un haut simple à col V et donnez du volume en bas : jupe évasée, pantalon large, poches sur les côtés.</p>
<h2>Votre taille est bien marquée</h2>
<p>Suivez-la avec une robe portefeuille, une ceinture ou un haut rentré.</p>
<h2>Votre taille est peu marquée</h2>
<p>Dessinez-la avec un blazer cintré ou une robe resserrée sous la poitrine.</p>
<h2>Votre ventre est rond</h2>
<p>Les matières fluides glissent sans coller. Une veste ouverte crée une ligne verticale qui allonge. Choisissez des hauts qui s'arrêtent sous le ventre, au milieu des hanches, plutôt qu'au plus large.</p>
<h2>Vous avez une poitrine généreuse</h2>
<p>Un col V ou un cache-cœur dégage le cou. Prenez la chemise à la taille de votre poitrine, puis faites reprendre la taille si besoin : les boutons ne tireront pas.</p>
<h2>Vous n'aimez pas montrer vos bras</h2>
<p>Les manches trois-quarts et les manches fluides couvrent sans tenir chaud. Un gilet léger rend le même service sur une robe sans manches.</p>
<h2>Vos cuisses frottent en été</h2>
<p>Un cycliste fin sous la robe évite les irritations, et il ne se voit pas s'il est proche de votre couleur de peau.</p>
<h2>Vous êtes petite</h2>
<p>Taille haute, veste courte et teintes proches de haut en bas donnent une impression de longueur.</p>
<h2>Vous êtes grande</h2>
<p>Profitez des manteaux longs et des pantalons amples. Vérifiez surtout la longueur des manches et de l'entrejambe.</p>
<h2>La règle des volumes</h2>
<p>Ample en bas, plus ajusté en haut, ou l'inverse. Si tout est large, montrez vos poignets ou vos chevilles pour alléger la tenue.</p>
<p>Même une belle coupe tombe mal si le vêtement est trop petit ou trop grand. Prenez deux minutes avec le <a href="/conseils/guide-des-tailles-femme.html">guide des tailles</a>.</p>"""),

("guide-des-tailles-femme", "Guide des tailles", "Guide des tailles femme : du 34 au 48 (XS à 4XL)",
 "Tableau des tailles femme du 34 au 48, de XS à 4XL. Comment prendre ses mesures et choisir entre deux tailles quand on achète ses vêtements en ligne.",
 "Guide des tailles femme : choisir la bonne taille en ligne", """
<p class="chapo">Un 38 n'a pas les mêmes mesures dans toutes les marques. Pour ne pas vous tromper, comparez vos propres mesures au tableau ci-dessous.</p>
<h2>Prendre ses mesures en deux minutes</h2>
<ul><li><strong>Poitrine :</strong> à l'endroit le plus fort, le mètre bien horizontal.</li><li><strong>Tour de taille :</strong> au creux, au-dessus du nombril.</li><li><strong>Hanches :</strong> à l'endroit le plus large.</li></ul>
<p>Le mètre touche la peau sans serrer. Vous n'en avez pas ? Prenez une ficelle, puis mesurez-la avec une règle.</p>
<h2>Tableau des tailles, du 34 au 48</h2>""" + tableau() + """
<p>D'une marque à l'autre, un 46 peut s'appeler XXL ou 3XL : fiez-vous aux centimètres, pas aux lettres. Ces mesures sont indicatives, et toutes les pièces n'existent pas dans toutes les tailles.</p>
<h2>Vous êtes entre deux tailles ?</h2>
<ul><li>Maille, jersey ou tissu avec élasthanne : la plus petite convient souvent.</li><li>Tissu rigide ou satiné : prenez plutôt la plus grande.</li><li>Haut : fiez-vous à la poitrine.</li><li>Pantalon ou jupe : regardez la taille et les hanches.</li><li>Robe : partez de votre mesure la plus forte.</li></ul>
<h2>Comment savoir si c'est la bonne taille ?</h2>
<ul><li>Les boutons ne tirent pas.</li><li>La couture d'épaule tombe au bord de l'épaule, sauf pour une coupe ample.</li><li>Vous levez les bras et vous vous asseyez sans gêne.</li></ul>
<h2>Un doute ?</h2>
<p>Envoyez vos trois mesures à <a href="mailto:sav@discount-live.fr">sav@discount-live.fr</a> : on vous dira quelle taille prendre.</p>"""),

("quelle-tenue-pour-quelle-occasion", "Une tenue pour chaque occasion", "Tenue femme : travail, détente, mariage, soirée",
 "Que porter au travail, à la maison, au restaurant, à un mariage ou en soirée ? Des idées de tenues femme complètes, du haut jusqu'aux chaussures.",
 "Quelle tenue pour quelle occasion ? Travail, détente, mariage…", """
<p class="chapo">Avant de choisir, demandez-vous où vous allez, pour combien de temps, et si vous devrez beaucoup marcher. Voici des tenues complètes, du matin au soir.</p>
<h2>Pour la détente, à la maison</h2>
<p>À la maison aussi, on peut aimer ce qu'on porte. Choisissez des matières douces qui suivent vos mouvements : coton, maille fine ou molleton léger.</p>
<ul><li><strong>Cocooning :</strong> un pantalon large en maille, un débardeur et un long gilet.</li><li><strong>Prête à ouvrir la porte :</strong> un ensemble assorti, haut et pantalon de la même couleur.</li><li><strong>Dimanche tranquille :</strong> une robe pull et de grosses chaussettes.</li></ul>
<p>Une astuce : osez le total look, avec la même couleur en haut et en bas. Même en tenue confortable, vous avez l'air apprêtée.</p>
<h2>Pour une sortie décontractée</h2>
<p>Courses, promenade ou café entre amies : un jean, une maille douce et des baskets propres suffisent. Ajoutez un beau manteau ou une veste courte, et votre look prend de l'allure.</p>
<h2>Pour le travail</h2>
<ul><li><strong>Bureau classique :</strong> pantalon droit, haut uni, blazer et mocassins.</li><li><strong>Ambiance décontractée :</strong> jean foncé sans trous, chemise et bottines.</li><li><strong>Journée debout :</strong> pantalon souple à ceinture confortable, tunique en coton ou en viscose, chaussures plates à bonne semelle.</li></ul>
<p>Une touche personnelle suffit : un bijou, un foulard ou une jolie ceinture.</p>
<h2>Pour un entretien d'embauche</h2>
<p>Habillez-vous un peu mieux que l'équipe que vous allez rencontrer, dans des couleurs sobres. Essayez l'ensemble la veille, assise et debout. Si vous portez une jupe, glissez un collant de secours dans votre sac.</p>
<h2>Pour un restaurant ou un repas de famille</h2>
<p>Une robe midi avec des bottines, ou un pantalon fluide avec un chemisier. À table, on voit surtout le haut : choisissez-le en couleur ou avec un joli col. Prenez une taille souple, pour rester à l'aise tout le repas.</p>
<h2>Invitée à un mariage</h2>
<ul><li>Laissez le blanc, l'ivoire et le crème à la mariée.</li><li>Relisez l'invitation : un style ou une couleur y est parfois demandé.</li><li><strong>En ville :</strong> robe midi ou tailleur coloré, avec des talons moyens.</li><li><strong>À la campagne :</strong> robe longue fluide ou combinaison, avec des talons larges qui ne s'enfoncent pas dans l'herbe.</li><li>Prévoyez une étole pour le soir et des chaussures plates pour danser.</li></ul>
<h2>Pour une soirée</h2>
<p>Une matière brillante, un dos ouvert ou de grands bijoux : choisissez l'un des trois et gardez le reste simple. Une robe noire avec de belles boucles d'oreilles va à tout âge. Pas envie de robe ? Un pantalon noir et un haut satiné sont tout aussi chics.</p>
<h2>Selon la météo</h2>
<ul><li><strong>Grand froid :</strong> plusieurs couches fines tiennent plus chaud qu'un seul gros pull, et on en retire une à l'intérieur.</li><li><strong>Forte chaleur :</strong> robe ample ou pantalon léger, en coton, en lin ou en viscose.</li><li><strong>Temps incertain :</strong> un trench et des chaussures fermées.</li></ul>
<h2>Du bureau à la soirée</h2>
<p>Vous sortez directement après le travail ? Gardez la robe ou le pantalon noir. Remplacez le blazer par une veste plus habillée, les mocassins par des talons, et ajoutez des boucles d'oreilles. Cinq minutes suffisent.</p>
<p>Envie d'être élégante sans vous ruiner ? Ces astuces pour <a href="/conseils/bien-s-habiller-pas-cher.html">bien s'habiller pas cher</a> vous aideront.</p>"""),

("entretenir-ses-vetements", "Entretenir ses vêtements", "Entretenir ses vêtements : lavage et étiquettes",
 "Coton, viscose, satin, laine, velours : comment laver chaque matière, lire les symboles de l'étiquette et garder ses vêtements plus longtemps.",
 "Entretenir ses vêtements pour les garder plus longtemps", """
<p class="chapo">Beaucoup de vêtements s'abîment davantage au lavage qu'à l'usage. Regardez toujours l'étiquette en premier. Voici ensuite quelques repères généraux.</p>
<h2>Comment laver chaque matière ?</h2>
<ul><li><strong>Coton :</strong> solide et facile. Une eau trop chaude peut le faire rétrécir.</li><li><strong>Viscose :</strong> elle peut rétrécir et devient fragile une fois mouillée. Lavage délicat à froid ou à 30 °C selon l'étiquette, et peu d'essorage.</li><li><strong>Polyester :</strong> il sèche rapidement. Programme doux et fer tiède.</li><li><strong>Satin :</strong> sur l'envers et avec douceur, au lavage comme au repassage. S'il est en soie, suivez l'étiquette à la lettre.</li><li><strong>Laine :</strong> programme laine ou lavage à la main, puis séchage à plat.</li><li><strong>Velours :</strong> défroissez-le à la vapeur, sans l'écraser avec le fer.</li></ul>
<h2>Comprendre les symboles de l'étiquette</h2>
<ul><li><strong>Bassine :</strong> le lavage. Le nombre indique la température maximale.</li><li><strong>Main dans la bassine :</strong> lavage à la main.</li><li><strong>Triangle :</strong> les produits blanchissants, comme l'eau de Javel.</li><li><strong>Carré :</strong> le séchage. Avec un rond dedans, c'est le sèche-linge.</li><li><strong>Fer :</strong> plus il y a de points, plus il peut être chaud.</li><li><strong>Rond :</strong> le nettoyage chez un professionnel.</li><li><strong>Croix :</strong> c'est interdit.</li></ul>
<h2>Cinq gestes simples</h2>
<ul><li>Retournez vos vêtements avant de les laver.</li><li>Remontez les fermetures éclair, elles accrochent les autres pièces.</li><li>Ne remplissez pas trop le tambour.</li><li>Une pièce à peine portée ? Aérez-la au lieu de la laver.</li><li>Suspendez les vestes et les robes en tissu. Pliez les pulls et les robes en maille, sinon ils se déforment.</li></ul>
<h2>Une tache ?</h2>
<p>Tamponnez tout de suite avec un linge propre et un peu d'eau froide. Ne frottez pas : la tache s'étale et le tissu s'abîme.</p>"""),
]
NOMS = {p[0]: p[1] for p in PAGES}
SUITE = {  # deux lectures utiles à la fin de chaque page
 "qui-sommes-nous": ("bien-s-habiller-pas-cher", "guide-des-tailles-femme"), "acheter-vetements-live-tiktok": ("guide-des-tailles-femme", "qui-sommes-nous"),
 "bien-s-habiller-pas-cher": ("quelle-tenue-pour-quelle-occasion", "entretenir-ses-vetements"), "garde-robe-ideale-femme": ("bien-s-habiller-pas-cher", "s-habiller-selon-sa-morphologie"),
 "associer-les-couleurs-vetements": ("garde-robe-ideale-femme", "quelle-tenue-pour-quelle-occasion"), "s-habiller-selon-sa-morphologie": ("associer-les-couleurs-vetements", "garde-robe-ideale-femme"),
 "guide-des-tailles-femme": ("s-habiller-selon-sa-morphologie", "acheter-vetements-live-tiktok"), "quelle-tenue-pour-quelle-occasion": ("associer-les-couleurs-vetements", "entretenir-ses-vetements"),
 "entretenir-ses-vetements": ("garde-robe-ideale-femme", "bien-s-habiller-pas-cher")}

MARQUE = {  # une phrase différente par page : le nom et les mots recherchés, sans bourrage (Google le pénalise)
 "acheter-vetements-live-tiktok": "Discount Live présente en direct des vêtements femme à petits prix : robes, tops, pantalons et vestes.",
 "associer-les-couleurs-vetements": "Pendant les lives TikTok de Discount Live, demandez à voir deux couleurs côte à côte : c'est le meilleur moyen de se décider.",
 "s-habiller-selon-sa-morphologie": "Chez Discount Live, les vêtements sont portés en direct : vous jugez la coupe sur une vraie personne, pas sur une photo retouchée.",
 "guide-des-tailles-femme": "Ce tableau est aussi affiché sur les fiches des articles de discount-live.fr.",
 "quelle-tenue-pour-quelle-occasion": "Pour voir ces tenues portées en vrai, suivez Discount Live sur TikTok : robes, tops, pantalons et vestes y sont présentés et portés en direct.",
 "entretenir-ses-vetements": "Une question sur une pièce Discount Live ? Écrivez à sav@discount-live.fr."}

STYLE = """
.co{max-width:720px;margin:0 auto;padding:18px 16px 34px;font-size:16px;line-height:1.65}
.co h1{font:800 30px/1.2 "Playfair Display",Georgia,serif;margin:6px 0 14px}.co h2{font:700 21px/1.3 "Playfair Display",Georgia,serif;margin:28px 0 8px}
.co p{margin:0 0 12px}.co ul,.co ol{margin:0 0 12px;padding-left:22px}.co li{margin:0 0 7px}.co a{color:var(--rose);font-weight:700}
.co .chapo{font-size:18px;line-height:1.55}.co .fil{font-size:13px;color:#5f5450;margin:0}.co .fil a{font-weight:400}
.co .cc{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:12px 14px;margin:0 0 10px}.co .cc p{margin:0}
.co .cr{display:flex;gap:8px;margin:0 0 6px}.co .cr span{width:38px;height:38px;border-radius:50%;border:1px solid #b9a29b}.co .cr span:first-child{border-radius:8px;width:54px}
.co table{width:100%;border-collapse:collapse;font-size:14px}.co caption{font-size:13px;color:#5f5450;padding-bottom:8px;text-align:left}.co th,.co td{padding:7px 2px;border-bottom:1px solid var(--border);text-align:center}
.co .suite{border-top:1px solid var(--border);margin-top:30px;padding-top:4px}.co a.voir{display:block;background:var(--dark);color:var(--beige-txt);text-align:center;border-radius:8px;padding:14px;margin:24px 0 0;text-decoration:none}
.co .liste{list-style:none;padding:0}.co .liste li{background:var(--card);border:1px solid var(--border);border-radius:12px;margin:0 0 10px}.co .liste a{display:block;padding:14px;text-decoration:none;color:var(--dark)}.co .liste b{display:block;font:700 18px/1.3 "Playfair Display",Georgia,serif;margin-bottom:4px}.co .liste span{font-weight:400;font-size:14px;line-height:1.5}
"""


def page(adresse, titre, description, h1, corps, fil, donnees):
    e = lambda t: html.escape(t, quote=True)
    url = f"{SITE}/conseils/{adresse}"
    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{e(titre)}</title>
<meta name="description" content="{e(description)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{e(titre)}">
<meta property="og:description" content="{e(description)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/og-image.jpg">
<meta property="og:type" content="article">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="Discount Live">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#161616">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700;900&family=Playfair+Display:wght@600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css?v=819">
<style>{STYLE}</style>
<script type="application/ld+json">{json.dumps({"@context": "https://schema.org", "@graph": donnees}, ensure_ascii=False).replace("</", "<\\/")}</script>
</head>
<body>
<header><div class="header-top" style="justify-content:center"><a class="logo" href="/" style="text-decoration:none;color:inherit">DISCOUNT LIVE</a></div></header>
<main class="co">
<p class="fil">{fil}</p>
<h1>{e(h1)}</h1>
{corps}
</main>
<footer><p><strong>DISCOUNT LIVE</strong> • Mode femme à petits prix</p><div class="legal-links"><a href="/">Accueil</a><span>•</span><a href="/conseils/">Conseils mode</a><span>•</span><a href="{TIKTOK}" rel="noopener" target="_blank">TikTok</a><span>•</span><a href="/legal.html">Informations légales</a></div></footer>
</body>
</html>
"""


ORG = {"@type": "Organization", "name": "Discount Live", "url": SITE + "/", "logo": SITE + "/icon-512.png", "sameAs": [TIKTOK]}


def fil_donnees(*etapes):
    return {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u} for i, (n, u) in enumerate(etapes)]}


def main():
    dossier = os.path.join(RACINE, "conseils")
    os.makedirs(dossier, exist_ok=True)
    for ad, nom, titre, desc, h1, corps in PAGES:
        f = ad + ".html"
        genre = {"@type": "AboutPage", "name": h1, "about": ORG} if ad == "qui-sommes-nous" else {"@type": "Article", "headline": h1, "image": SITE + "/og-image.jpg", "datePublished": PUBLIE, "dateModified": PUBLIE, "author": ORG, "publisher": ORG}
        genre.update({"description": desc, "url": f"{SITE}/conseils/{f}", "mainEntityOfPage": f"{SITE}/conseils/{f}", "inLanguage": "fr-FR"})
        corps = corps.replace("%(tiktok)s", TIKTOK).strip()
        if ad in MARQUE:
            corps += f"\n<p>{MARQUE[ad]}</p>"
        corps += '\n<nav class="suite" aria-label="À lire aussi"><h2>À lire aussi</h2><ul>' + "".join(f'<li><a href="/conseils/{s}.html">{NOMS[s]}</a></li>' for s in SUITE[ad]) + '</ul></nav>\n<a class="voir" href="/">Découvrir la boutique Discount Live</a>'
        for signe in "?!:;»":  # espace insécable : le signe ne passe jamais seul à la ligne
            corps = corps.replace(" " + signe, "\u00a0" + signe)
        corps = corps.replace("24 h", "24\u00a0h")
        corps = corps.replace("« ", "«\u00a0")
        fil = f'<a href="/">Accueil</a> › <a href="/conseils/">Conseils mode</a> › {nom}'
        open(os.path.join(dossier, f), "w", encoding="utf-8").write(page(f, titre, desc, h1, corps, fil, [genre, fil_donnees(("Accueil", "/"), ("Conseils mode", "/conseils/"), (nom, "/conseils/" + f))]))
    liste = '<p class="chapo">Couleurs, tailles, silhouettes, tenues et petits budgets : des conseils de mode femme clairs, à lire en quelques minutes.</p><ul class="liste">' + "".join(
        f'<li><a href="/conseils/{p[0]}.html"><b>{p[1]}</b><span>{html.escape(p[3])}</span></a></li>' for p in PAGES) + '</ul><a class="voir" href="/">Découvrir la boutique Discount Live</a>'
    d = "Tous nos conseils de mode femme : associer les couleurs, choisir sa taille, s'habiller selon l'occasion ou sa silhouette, et rester élégante à petit prix."
    open(os.path.join(dossier, "index.html"), "w", encoding="utf-8").write(page("", "Conseils mode femme : couleurs, tailles et tenues", d, "Nos conseils de mode femme", liste, '<a href="/">Accueil</a> › Conseils mode',
        [{"@type": "CollectionPage", "name": "Conseils mode femme", "url": SITE + "/conseils/", "description": d, "inLanguage": "fr-FR", "publisher": ORG}, fil_donnees(("Accueil", "/"), ("Conseils mode", "/conseils/"))]))
    print(f"{len(PAGES)} pages de conseils + le sommaire")


if __name__ == "__main__":
    main()
