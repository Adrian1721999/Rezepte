/* Nährwerte: gerundete Durchschnittswerte je 100 g (roh bzw. wie gekauft) und Umrechnung von Mengen in Gramm */
(function (root) {
'use strict';
/* Je Zeile: Schreibweisen ; kcal Eiweiß Kohlenhydrate Fett ; Zusätze
   d = Gramm je ml (für EL, TL, Tasse), p = Gramm je Stück, Dose/Bund/Packung/... = Gramm je Einheit, z = Gewürz, ohne Menge egal
   ~ steht für beliebigen Wortanfang („~käse“ passt auf Bergkäse). Bei mehreren Treffern gewinnt der längste, dann der genauere. */
const TABLE = `
zucchini|zucchetti|courgettes? ; 19 1.6 2.2 0.4 ; p=200
~tomaten?|tomato(?:es)? ; 18 0.9 2.9 0.2 ; p=90 Dose=400 Glas=400
(?:cherry|kirsch|cocktail|dattel|mini)tomaten? ; 20 1 3 0.2 ; p=15 Dose=400 Packung=250 Handvoll=100
(?:passierte|gehackte|stückige|geschälte) tomaten|passata|tomaten passiert ; 26 1.3 4.3 0.2 ; d=1 Dose=400 Packung=500 Glas=690
(?:getrocknete|sonnengetrocknete) tomaten ; 210 7 20 11 ; p=8 Glas=180
tomatenmark|tomato paste ; 90 4.5 15 0.5 ; d=1.1 Dose=70
~ketchup ; 105 1.3 24 0.2 ; d=1.1
~paprika|~paprikaschoten?|spitzpaprika|bell peppers? ; 31 1 5 0.3 ; p=160
~zwiebeln?|schalotten?|onions?|shallots? ; 38 1.2 7.5 0.2 ; p=90
schalotten?|shallots? ; 45 1.5 9 0.2 ; p=30
frühlingszwiebeln?|lauchzwiebeln?|spring onions?|scallions? ; 32 1.8 4.7 0.2 ; p=18 Bund=120
röstzwiebeln? ; 590 6 40 45 ; d=.35
knoblauch|knoblauchzehen?|garlic|garlic cloves? ; 140 6 28 0.4 ; p=3 Zehe=3 Knolle=45 Kopf=45
lauch|porree|lauchstangen?|leeks? ; 30 2 3.5 0.3 ; p=200 Stange=200
~kartoffeln?|drillinge|potato(?:es)? ; 77 2 16 0.1 ; p=120
süßkartoffeln?|süsskartoffeln?|sweet potato(?:es)? ; 86 1.6 19 0.1 ; p=280
~pommes(?: frites)? ; 150 2.3 23 5 ;
auberginen?|eggplants? ; 24 1 3.5 0.2 ; p=280
~kürbis|butternut|pumpkin ; 28 1.1 5 0.1 ; p=1000
karotten?|möhren?|mohrrüben?|carrots? ; 38 0.9 7.5 0.2 ; p=80 Bund=500
bro(?:kk|cc)oli|brokkoliröschen ; 34 2.9 3.5 0.4 ; p=400 Kopf=400
blumenkohl|blumenkohlröschen|cauliflower ; 25 2 3 0.3 ; p=800 Kopf=800
rosenkohl ; 43 4 4.5 0.3 ;
kohlrabi ; 26 1.9 3.9 0.1 ; p=250
~kohl|wirsing|pak choi|sauerkraut|cabbage ; 26 1.4 4 0.2 ; p=900 Kopf=900 Dose=500
pak choi ; 14 1.5 1.5 0.2 ; p=150
~spinat|babyspinat|spinach ; 23 2.9 1.5 0.4 ; Handvoll=30 Packung=450
~gurken?|cucumbers? ; 14 0.6 2.2 0.2 ; p=400
gewürzgurken?|essiggurken?|cornichons? ; 20 0.7 3 0.2 ; p=30 Glas=360
champignons?|~pilze?|pfifferlinge|mushrooms? ; 24 2.8 1.5 0.3 ; p=18 Packung=250
~erbsen|peas ; 78 5.5 11 0.4 ; Dose=280
zuckerschoten ; 45 3 6.5 0.2 ;
~bohnen|beans ; 110 7.5 15 0.6 ; Dose=250 Glas=250
grüne bohnen|buschbohnen|prinzessbohnen ; 32 2 4.5 0.2 ;
edamame ; 125 11.5 7 5.5 ;
kichererbsen|chickpeas ; 125 7 17 2.3 ; Dose=250 Glas=250
getrocknete (?:kichererbsen|~bohnen) ; 340 21 48 4 ;
~linsen|lentils ; 340 24 51 1.6 ; d=.8 Dose=240
mais|maiskörner|zuckermais|corn ; 86 3.2 15.5 1.3 ; Dose=285
maiskolben ; 90 3.3 16 1.3 ; p=200
~spargel|asparagus ; 20 2.1 2.2 0.1 ; p=50 Bund=500
stangensellerie|staudensellerie|celery ; 16 0.8 1.8 0.2 ; p=40 Stange=40
~sellerie ; 32 1.6 4.5 0.3 ; p=700 Stange=40 Knolle=700
rote be(?:te|ete) ; 43 1.6 8 0.1 ; p=130
fenchel|fenchelknollen? ; 27 1.9 3.5 0.2 ; p=250 Knolle=250
radieschen|rettich ; 16 0.8 2.2 0.1 ; p=12 Bund=150
~salat|rucola|salatherzen|lettuce ; 16 1.4 1.8 0.2 ; p=300 Kopf=300 Handvoll=20 Bund=80 Blatt=10 Packung=125
avocados?|avocadohälften ; 190 2 2 19 ; p=150
chilischoten?|~peperoni|jalape(?:n|ñ)os?|chilis?|chilies ; 40 1.9 7 0.4 ; p=10 z
ingwer|ginger ; 75 1.8 15 0.8 ; p=15 cm=5 z
~oliven|olives ; 145 1 3 14 ; p=4 Glas=160
kapern ; 25 2.4 2 0.9 ; z
artischocken|artischockenherzen ; 45 2.5 5 0.5 ; p=40 Glas=170 Dose=240
sojasprossen|mungbohnensprossen|sprossen ; 30 3 4 0.2 ;
~gemüse|suppengrün ; 45 2.3 7 0.3 ; Packung=450 Bund=300
~hackfleisch|~hack|gehacktes|ground beef|minced (?:beef|meat) ; 235 18 0 18 ; Packung=500
rinderhackfleisch|rinderhack|tatar ; 210 20 0 14 ; Packung=500
(?:veganes?|vegetarisches?) hack(?:fleisch)?|sojahack ; 170 17 7 8 ; Packung=250
sojagranulat|sojaschnetzel|sojamedaillons|soja granulat ; 340 50 25 2 ; d=.35
hähnchen|hühnchen|~hähnchen|hähnchenfleisch|huhn|hühnerfleisch|chicken ; 145 21 0 6.5 ; p=1200
(?:hähnchen|hühner|hühnchen)(?:brust|brustfilet|innenfilets?|geschnetzeltes|filet)|chicken breasts? ; 106 23.5 0 1.2 ; p=170
(?:hähnchen|hühner)(?:schenkel|keulen?)|chicken thighs? ; 180 18.5 0 11.5 ; p=200
puten?(?:brust|fleisch|filet|schnitzel|geschnetzeltes)?|truthahn|turkey ; 107 24 0 1 ; p=150
rind(?:fleisch|erfilet|ergulasch|erhüfte)?|~gulasch|~rouladen?|beef ; 150 21 0 7 ; p=180
~steaks? ; 160 22 0 8 ; p=220
schwein(?:efleisch|efilet|elende|eschnitzel|egulasch|enacken)|~schnitzel|~koteletts?|pork ; 150 21 0 7 ; p=150
~lammfleisch|lamm|lammkeule ; 200 19 0 14 ;
~entenbrust|ente ; 220 18 0 16 ; p=300
~speck|~speckwürfel|bacon|pancetta|guanciale ; 330 16 0.7 29 ; d=.5 p=12 Scheibe=12 Packung=125
~schinken|~kochschinken ; 115 20 1 3.5 ; p=20 Scheibe=20 Packung=150
(?:roher|serrano|parma|prosciutto)\\s?~schinken|parmaschinken|serranoschinken|prosciutto ; 230 27 0.5 13 ; Scheibe=12 p=12
~salami|chorizo ; 380 21 2 32 ; p=5 Scheibe=5
~wurst|~würste|~würstchen ; 280 13 1.5 25 ; p=90
~lachs|salmon ; 205 20 0 13.5 ; p=150
räucherlachs ; 175 22 0.5 9.5 ; Scheibe=25 Packung=200
thunfisch(?: im eigenen saft| in wasser)?|tuna ; 110 25 0 1 ; Dose=140
~garnelen|shrimps?|prawns? ; 85 18.5 0.5 1 ; p=12 Packung=225
~fisch|~kabeljau|~seelachs|~dorsch|zander|pangasius ; 82 18 0 0.9 ; p=150
forellen? ; 115 20 0 4 ; p=250
~tofu ; 130 14 1.8 7.5 ; Packung=200 p=200
seidentofu ; 55 5.5 1.5 3 ; Packung=400
tempeh ; 190 19 8 10 ; Packung=200
seitan ; 145 26 4 2 ; Packung=200
seitan-?\\s?(?:fix|pulver|basis)|weizengluten|glutenpulver|gluten ; 370 77 13 2 ; d=.5
eier?|eggs? ; 145 12.5 0.8 10.3 ; p=55
eigelbe?|egg yolks? ; 330 16 0.6 29 ; p=18
eiweiße?|eiklar|egg whites? ; 50 11 0.7 0.2 ; p=33 d=1
~milch|milk ; 64 3.4 4.8 3.5 ; d=1.03 Glas=200 Packung=1000
fettarme milch|magermilch ; 47 3.5 5 1.5 ; d=1.03 Glas=200
hafer(?:milch|drink) ; 45 0.8 7.5 1.4 ; d=1 Packung=1000
soja(?:milch|drink) ; 38 3.4 1.7 1.9 ; d=1 Packung=1000
mandel(?:milch|drink) ; 20 0.6 1 1.4 ; d=1 Packung=1000
buttermilch|buttermilk ; 38 3.4 4.1 0.7 ; d=1 Becher=500
kondensmilch ; 135 6.6 10 7.5 ; d=1.05 Dose=340
gezuckerte kondensmilch|milchmädchen ; 325 8 55 8 ; d=1.3 Dose=400
kokosmilch|kokoscreme|coconut milk ; 180 1.8 3 18 ; d=1 Dose=400
~sahne|schlagobers|rahm|heavy cream|cream ; 300 2.4 3.3 31 ; d=1 Becher=200
(?:koch|soja|hafer)(?:sahne|cuisine|creme)|cremefine|cuisine ; 165 2.5 4.5 15 ; d=1 Becher=200 Packung=200
saure sahne|sauerrahm|sour cream ; 117 3 3.7 10 ; d=1 Becher=200
schmand ; 240 2.5 3.2 24 ; d=1 Becher=200
cr[eè]me fra[iî]che ; 290 2.4 2.7 30 ; d=1 Becher=150
~butter ; 740 0.7 0.6 82 ; d=.95 Stück=250 Packung=250
margarine|vegane butter|vegane margarine ; 700 0.2 0.4 78 ; d=.95 Packung=500
butterschmalz|ghee|schmalz ; 890 0 0 99 ; d=.9
~käse|gouda|emmentaler|cheddar|cheese|raclette|gruyère ; 370 25 0.5 30 ; d=.45 Scheibe=25 Packung=200
~frischkäse|cream cheese|philadelphia ; 250 5.5 3.5 24 ; d=1 Packung=200 Becher=200
körniger frischkäse|hüttenkäse|cottage cheese ; 98 12.5 2.7 4 ; d=1 Becher=200 Packung=200
~mozzarella|mozzarellakugeln? ; 250 18.5 1 19 ; p=125 Kugel=125 Packung=125 d=.45
burrata ; 260 11 1 24 ; p=125 Kugel=125 Packung=125
~parmesan|grana padano|pecorino ; 400 33 0.5 29 ; d=.4
feta|fetakäse|schafskäse|hirtenkäse ; 270 16 1 22.5 ; Packung=200 p=200 d=.6
halloumi|grillkäse ; 320 22 2 25 ; Packung=225 p=225 Scheibe=30
ziegenkäse|ziegenfrischkäse|camembert|brie ; 290 19 1 23 ; Scheibe=25 Packung=150
mascarpone ; 400 4.5 4 41 ; d=1 Becher=250 Packung=250
ricotta ; 150 9 3.5 11 ; d=1 Becher=250 Packung=250
~quark ; 107 11 3.5 5 ; d=1.05 Becher=250 Packung=250
magerquark ; 67 12 4 0.2 ; d=1.05 Becher=250 Packung=500
skyr ; 63 11 4 0.2 ; d=1.05 Becher=400
~jogh?urt|yogh?urt ; 65 3.8 5 3.5 ; d=1.03 Becher=150
griechischer jogh?urt|greek yogh?urt ; 120 5 4 9.5 ; d=1.05 Becher=150
sojajogh?urt|soja-jogh?urt|pflanzenjogh?urt ; 50 4 2.2 2.3 ; d=1.03 Becher=150
~nudeln|spaghetti|spagetti|penne|pasta|linguine|tagliatelle|rigatoni|fusilli|farfalle|makkaroni|lasagneplatten|lasagneblätter|orzo|noodles ; 355 12.5 71 1.5 ; Packung=500 p=18 Blatt=18 Handvoll=60
vollkorn(?:nudeln|spaghetti|penne|pasta) ; 340 13.5 62 2.5 ; Packung=500
glasnudeln|reisnudeln|reisbandnudeln ; 350 4 81 0.5 ; Packung=200
gnocchi|schupfnudeln ; 165 4 34 0.8 ; Packung=500
tortellini|ravioli ; 260 11 38 7 ; Packung=250
spätzle ; 190 7 34 2.5 ; Packung=400
~reis|rice ; 350 7 78 0.8 ; d=.85 Tasse=180 Packung=500 Glas=170
(?:gekochter|gegarter) ~reis|~reis gekocht ; 130 2.7 28 0.3 ; Tasse=160
reispapier(?:blätter)?|reisblätter|rice paper ; 340 1 83 0.3 ; p=9 Blatt=9 Packung=250
couscous|bulgur ; 350 12 69 1.5 ; d=.75
quinoa|hirse|buchweizen ; 360 13 61 5.5 ; d=.75
~grieß|polenta|maisgrieß ; 350 11 72 1 ; d=.7
haferflocken|oats ; 370 13.5 59 7 ; d=.4
müsli|granola ; 400 9.5 62 11 ; d=.45
~mehl|flour ; 345 10.5 72 1 ; d=.62
mandelmehl ; 380 40 6 15 ; d=.45
kichererbsenmehl ; 360 21 52 6 ; d=.5
~stärke|cornstarch ; 345 0.3 85 0.1 ; d=.6
paniermehl|semmelbrösel|panko|breadcrumbs ; 360 11 73 2 ; d=.45
~brot|~brote|toast|toastbrot|bread|ciabatta|baguettes? ; 250 8.5 48 2 ; Scheibe=45 p=45
baguettes?|ciabatta ; 260 8.5 53 1.5 ; p=250 Scheibe=20
~brötchen|semmeln?|burger buns?|buns? ; 275 9 52 3 ; p=60
wraps?|~tortillas?|~fladen ; 300 8 50 7 ; p=60 Packung=370
naan|fladenbrot|pita ; 270 9 52 2.5 ; p=100
blätterteig|croissants? ; 385 5.5 36 24 ; Packung=275 Rolle=275 p=60
pizzateig|flammkuchenteig ; 265 7.5 48 4.5 ; Packung=400 p=400
filoteig|yufkateig ; 300 8.5 62 1.5 ; Packung=250 Blatt=25
~öl|oil ; 885 0 0 100 ; d=.92
(?:rohr|puder|brauner|weißer|braun)?\\s?~zucker|sugar ; 400 0 100 0 ; d=.85
vanillezucker ; 395 0 98 0 ; p=8 Packung=8 d=.85
honig|honey ; 320 0.4 80 0 ; d=1.4
~sirup|ahornsirup|agavendicksaft|maple syrup ; 290 0 72 0 ; d=1.35
~erythrit|xylit|süßstoff|süßungsmittel|stevia ; 0 0 0 0 ; d=.85 z
~marmelade|~konfitüre ; 250 0.4 61 0.1 ; d=1.3
nutella|nuss-nougat-creme|nougatcreme ; 540 6 57 31 ; d=1.2
~schokolade|~schoko|schokodrops|schokotropfen|kuvertüre|chocolate(?: chips)? ; 530 6.5 52 32 ; d=.65 Tafel=100 p=100
backkakao|kakao|kakaopulver|cocoa ; 350 20 12 21 ; d=.45
~proteinpulver|eiweißpulver|whey|~protein powder ; 380 76 8 5 ; d=.4
erdnuss(?:butter|mus)|peanut butter ; 615 25 13 50 ; d=1.07
mandelmus|cashewmus|~nussmus ; 610 20 14 52 ; d=1.07
tahini?|sesammus|sesampaste ; 620 21 10 55 ; d=1.05
hummus ; 250 7.5 12 18 ; d=1.05 Becher=175 Packung=175
~nüsse|~nusskerne|~nuss|mandeln?|cashews?|cashewkerne|pistazien|pinienkerne|almonds ; 610 20 13 52 ; d=.6 p=1.5 Handvoll=30
~erdnüsse|erdnusskerne|peanuts ; 590 26 12 49 ; d=.6 p=.8 Handvoll=30
walnüsse|walnusskerne|haselnüsse|pekannüsse ; 670 15 9 63 ; d=.5 p=4 Handvoll=30
muskatnuss|muskat ; 480 6 45 36 ; d=.45 z
~kokosraspeln?|kokosflocken ; 660 6 7 65 ; d=.35
~sesam|sesamsamen|sesamkörner ; 570 20 10 50 ; d=.6
chiasamen|leinsamen|sonnenblumenkerne|kürbiskerne ; 540 22 8 42 ; d=.65
~essig|~balsamico|vinegar ; 25 0.1 3 0 ; d=1 z
balsamico|aceto balsamico|balsamicoessig|balsamicocreme ; 100 0.5 20 0 ; d=1.05
sojaso(?:ß|ss)e|sojasauce|tamari|soy sauce ; 60 8 6 0 ; d=1.1
(?:teriyaki|hoisin|bbq|barbecue|süß-?saure?|sweet-?chili)[\\s-]?(?:so(?:ß|ss)e|sauce) ; 160 2 37 0.3 ; d=1.15
(?:worcester|worcestershire|fisch|austern|chili|tabasco)[\\s-]?(?:so(?:ß|ss)e|sauce)|sriracha|tabasco|sambal oelek ; 70 3 14 0.5 ; d=1.1 z
~senf|mustard ; 95 6 6 5 ; d=1.05 p=10
~mayonnaise|~mayo ; 690 1 3 75 ; d=.95
~pesto ; 420 5 6 42 ; d=1 Glas=190
~currypaste|harissa|misopaste|miso|gochujang ; 150 5 20 5 ; d=1.1
~brühe|~fond|~bouillon|broth|stock ; 4 0.3 0.4 0.1 ; d=1 Glas=400 Würfel=10
(?:gemüse|hühner|rinder)?brüh(?:pulver|würfel)|~brühpulver|~brühwürfel|gekörnte brühe ; 220 10 25 8 ; d=.8 p=10 Würfel=10 z
hefeflocken|nutritional yeast ; 350 48 20 5 ; d=.35
(?:frische |frisch)?hefe ; 105 12 11 1.5 ; p=42 Würfel=42 Packung=7
trockenhefe ; 325 40 35 6 ; d=.6 Packung=7 p=7
backpulver|natron|baking powder|baking soda ; 100 0 25 0 ; d=.9 Packung=15 p=15 z
gelatine|gelatineblätter|agar-?agar ; 340 84 0 0 ; p=2 Blatt=2 Packung=9
puddingpulver|vanillepuddingpulver ; 350 0.5 85 0.2 ; Packung=37 p=37
äpfel|apfel|apples? ; 54 0.3 12 0.2 ; p=160
birnen?|pears? ; 57 0.4 13 0.2 ; p=170
bananen?|bananas? ; 90 1.1 20 0.3 ; p=115
zitronen?|limetten?|lemons?|limes? ; 35 0.8 4 0.4 ; p=70 Scheibe=8
(?:zitronen|limetten)(?:saft|abrieb|schale|zesten)|(?:saft|abrieb|schale)(?: von)?(?: einer)? (?:zitrone|limette)|(?:lemon|lime) juice ; 25 0.4 4 0.2 ; d=1 p=35 z
orangen?|mandarinen?|oranges? ; 47 0.9 9 0.2 ; p=150
~saft|juice ; 45 0.5 10 0.1 ; d=1.03 Glas=200
~beeren?|~berry|~berries ; 45 1 7 0.5 ; Handvoll=60 Packung=125 p=3
erdbeeren? ; 33 0.8 6 0.4 ; p=15 Handvoll=80 Packung=500
~trauben ; 70 0.7 16 0.3 ; p=5
mangos? ; 62 0.7 14 0.4 ; p=300
ananas ; 55 0.5 12 0.2 ; p=900 Dose=340 Scheibe=50
pfirsiche?|nektarinen?|aprikosen?|pflaumen?|zwetschgen? ; 45 0.9 9 0.2 ; p=90 Dose=480
~kirschen ; 60 1 13 0.3 ; Glas=350
granatapfel|granatapfelkerne ; 75 1.2 15 1 ; p=130 d=.65
apfelmus|apfelmark ; 60 0.3 14 0.2 ; d=1.05 Glas=360
datteln?|rosinen|cranberries|feigen ; 290 2.2 68 0.4 ; p=8 d=.65 Handvoll=30
~wein|weißwein|rotwein|wine ; 80 0.1 2.5 0 ; d=1 Glas=200
bier ; 43 0.5 3.5 0 ; d=1 Dose=330
kaffee|espresso|tee ; 2 0.1 0.3 0 ; d=1 Tasse=150 z
~wasser|water ; 0 0 0 0 ; d=1 z
~salz|salt ; 0 0 0 0 ; d=1.2 z
~pfeffer|pfefferkörner|pepper ; 270 10 45 3.3 ; d=.5 z
paprika\\s?pulver|(?:edelsüßes?|geräuchertes?|rosenscharfes?) paprika\\s?(?:pulver)?|paprika (?:edelsüß|rosenscharf|geräuchert) ; 290 14 25 13 ; d=.5 z
(?:zwiebel|knoblauch)(?:pulver|granulat)|(?:garlic|onion) powder ; 340 14 68 1 ; d=.6 z
curry|currypulver|kurkuma|kreuzkümmel|kümmel|cumin|koriandersamen|garam masala|zimt|zimtstangen?|chilipulver|chiliflocken|cayennepfeffer|~gewürz|~gewürze|~gewürzmischung|nelken|kardamom|sternanis|safran|vanille|vanilleextrakt|vanilleschoten?|vanillearoma|lorbeerblatt|lorbeerblätter|liquid smoke|cinnamon|turmeric ; 300 10 40 10 ; d=.45 p=2 Stange=3 z
~petersilie|basilikum|schnittlauch|koriander|dill|minze|rosmarin|thymian|oregano|salbei|majoran|kresse|~kräuter|estragon|parsley|basil|cilantro ; 45 3.5 5 0.8 ; d=.15 Bund=30 p=2 Topf=25 Packung=25 Handvoll=10 z
`;
const CUT = '(?:filets?|würfel|scheiben|streifen|stücke?|stückchen|raspeln?|spalten|ringe|hälften)?';
const FOODS = TABLE.trim().split('\n').map(line => {
  const [re, vals, opt] = line.split(/\s+;\s*/), o = { v: vals.trim().split(/\s+/).map(Number), u: {} };
  (opt || '').trim().split(/\s+/).filter(Boolean).forEach(x => { const [k, v] = x.split('='); if (k === 'z') o.z = true; else if (k === 'd') o.d = +v; else if (k === 'p') o.p = +v; else o.u[k] = +v; });
  o.re = new RegExp('(?<![a-zäöüßéè])(?:' + re.replace(/~/g, '([a-zäöüßéè-]*)') + ')' + CUT + '(?![a-zäöüßéè])', 'g');
  return o;
});
const cache = new Map();
function find(name) {
  const s = name.normalize('NFC').toLowerCase().replace(/\([^)]*\)/g, ' ').split(/\s(?:oder|bzw\.?|or|für|zum|zur)\s/)[0].replace(/,/g, '').replace(/\s+/g, ' ').trim();
  if (cache.has(s)) return cache.get(s);
  let best = null, len = 0;
  for (const f of FOODS) for (const m of s.matchAll(f.re)) {
    const score = m[0].length - m.slice(1).join('').length / 100; // bei Gleichstand gewinnt der genauere Name: Kokosmilch vor ~milch
    if (score > len) { best = f; len = score; }
  }
  if (cache.size > 5000) cache.clear();
  cache.set(s, best); return best;
}

const VOL = { ml: 1, cl: 10, dl: 100, l: 1000, EL: 15, TL: 5, Tasse: 240, Cup: 240, Schuss: 10, Spritzer: 3, Tropfen: .05 };
const WEIGHT = { g: 1, kg: 1000, mg: .001, oz: 28.35, lb: 453.6, Prise: .3, 'Msp.': .3 };
const COMMON = { Handvoll: 30, Zweig: 2, Blatt: 1, Becher: 200, Dose: 400 };
const isWeight = u => u in WEIGHT;
/* Menge einer Zutat in Gramm, null = unbekannt */
function grams(i, food, own) {
  const a = i.max ? (i.amount + i.max) / 2 : i.amount;
  if (WEIGHT[i.unit]) return a * WEIGHT[i.unit];
  if (own && own.g && own.g[i.unit]) return a * own.g[i.unit];
  const inName = i.name.match(/(?:\(|à |a |je |x )\s*(?:à |je |ca\.? )?(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)\b/i); // „2 Dosen (400 g) Tomaten“
  if (inName && !VOL[i.unit]) return a * parseFloat(inName[1].replace(',', '.')) * (/^(?:kg|l)$/i.test(inName[2]) ? 1000 : 1);
  if (!food) return VOL[i.unit] && /^(?:ml|cl|dl|l)$/.test(i.unit) ? a * VOL[i.unit] : null;
  if (food.u[i.unit]) return a * food.u[i.unit];
  if (VOL[i.unit]) return a * VOL[i.unit] * (food.d || (i.unit === 'EL' || i.unit === 'TL' || i.unit === 'Tasse' || i.unit === 'Cup' ? .6 : 1));
  if ((!i.unit || i.unit === 'Stück' || i.unit === 'Kopf' || i.unit === 'Knolle' || i.unit === 'Stange') && food.p) return a * food.p * (/\b(?:große[rsn]?|large)\b/i.test(i.name) ? 1.25 : /\b(?:kleine[rsn]?|small)\b/i.test(i.name) ? .75 : 1);
  return COMMON[i.unit] ? a * COMMON[i.unit] : null;
}
/* own: eigene Werte {Schlüssel: {v:[kcal,E,KH,F], g:{Einheit: Gramm}}}. Ergebnis pro Person plus Rechenweg */
function nutrition(recipe, own, keyOf) {
  const sum = [0, 0, 0, 0], rows = [];
  for (const i of recipe.ingredients) {
    if (i.head) continue;
    const key = keyOf(i.name), mine = own && own[key], food = find(i.name), v = mine && mine.v || food && food.v, row = { i, key, mine: !!mine, g: null, v: null, why: '' };
    rows.push(row);
    if (/\bzum (?:kochen|köcheln|garen|blanchieren|abkochen)\b/i.test(i.name) || !mine && food && food.z && i.amount == null) { row.why = 'zählt kaum'; continue; }
    if (/\b(?:zum frittieren|zum ausbacken)\b/i.test(i.name)) { row.why = 'Frittierfett'; row.miss = true; continue; }
    if (i.amount == null) { row.why = 'keine Menge'; row.miss = true; continue; }
    row.g = grams(i, food, mine);
    if (!v || row.g == null) {
      if (food && food.z && !mine) { row.why = 'zählt kaum'; continue; }
      row.why = v ? 'Gewicht unbekannt' : 'nicht in der Tabelle'; row.miss = true; continue;
    }
    row.v = v.map(x => x * row.g / 100); row.v.forEach((x, n) => sum[n] += x);
  }
  return { per: sum.map(x => x / recipe.servings), rows, miss: rows.filter(r => r.miss), any: rows.some(r => r.v) };
}
root.Naehr = { nutrition, find, isWeight, FOODS };
if (typeof module !== 'undefined' && module.exports) module.exports = root.Naehr;
})(typeof window !== 'undefined' ? window : globalThis);
