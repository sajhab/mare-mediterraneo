/* The places map on the home page: a satellite map of Puglia where a small car
   drives from the house to the place the guest picks.
   Land: Copernicus Sentinel-2. Roads: OpenStreetMap through Overture Maps.
   Texts and photos of the places come from the list D in home.html.
   MAP holds each road as steps in 1/100000 of the picture's width. */
(function () {
  var MAP = {"home":[73008,49463],"spiaggia-torre-chianca":{"km":0.4,"d":[73008,49463,127,-152]},"lecce":{"km":15,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-403,-15,-11,27,-30,-10,-111,156,-107,325,-219,445,-94,289,-107,103,-34,62,-153,720,-13,258,-154,363,-8,147,42,277,26,66,-56,347,5,111,-54,137,7,397,30,257,-37,287,45,320,-19,3,0,22,-46,-4,-17,17,14,14,-12,18,59,47,17,38,52,16,57,50,-69,52,26,75,-41,46,-4,34,42,47,-1,70,-80,-8]},"ostuni":{"km":79,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-390,-7,-35,-22,-33,21,-81,-3,-276,-92,-82,-63,-45,-226,-433,-726,-540,-199,-60,5,-184,73,-396,-85,-460,-193,-146,-96,-22,8,-659,1758,-221,293,-90,63,-338,136,-117,101,-145,28,-189,96,-123,20,-69,-13,7,19,-38,49,-45,5,-225,-353,-376,-473,-250,-436,-254,-352,-477,-964,-283,-621,-109,-161,-208,-176,-69,-91,-28,-91,-32,-264,-39,-105,-341,-579,-217,-480,-294,-460,-202,-473,-276,-498,-477,-1083,-162,-324,-141,-424,-230,-426,-116,-370,-223,-428,-69,-95,-81,-46,-1108,-204,-106,-49,-141,-111,-89,-112,-57,-128,-227,-1004,-59,-120,-122,-129,-524,-305,-183,-176,-96,-64,-291,-91,-477,-249,-540,-167,-92,-45,-2698,-2066,-315,-297,-132,-52,-282,-51,-945,-256,-2059,-1628,-103,-47,-895,-263,-133,-40,-239,-76,-22,-7,-99,-31,-38,-23,7,-25,22,1,29,35,-2,7,-10,29,-5,8,-22,8,-71,-23,-44,-50,-132,-42,-132,287,-47,42,-240,96,-184,133,-368,17,-56,45,-70,99,-53,32,-584,112,-132,80,-240,238,-146,30,-107,50,-170,44,-167,95,-147,48,-367,5,-53,-35,-25,-67,-18,104,-76,75,-42,-23]},"alberobello":{"km":115,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-390,-7,-35,-22,-33,21,-81,-3,-276,-92,-82,-63,-45,-226,-433,-726,-540,-199,-60,5,-184,73,-396,-85,-460,-193,-146,-96,-22,8,-659,1758,-221,293,-90,63,-338,136,-117,101,-145,28,-189,96,-123,20,-69,-13,7,19,-38,49,-52,1,-218,-349,-376,-473,-250,-436,-254,-352,-477,-964,-283,-621,-109,-161,-208,-176,-69,-91,-28,-91,-32,-264,-39,-105,-341,-579,-217,-480,-294,-460,-202,-473,-276,-498,-477,-1083,-162,-324,-141,-424,-230,-426,-116,-370,-223,-428,-69,-95,-81,-46,-1108,-204,-106,-49,-141,-111,-89,-112,-54,-118,-230,-1014,-59,-120,-76,-92,-106,-78,-464,-264,-183,-176,-96,-64,-291,-91,-477,-249,-540,-167,-92,-45,-2698,-2066,-315,-297,-132,-52,-282,-51,-879,-229,-97,-45,-2069,-1633,-1090,-327,-1988,-638,-2136,-1173,-864,-185,-124,-48,-1011,-728,-1623,-843,-370,-108,-300,-117,-351,-216,-405,-130,-182,-21,-2325,-69,-171,-39,-607,-250,-43,-24,-41,-89,-200,156,-182,111,45,56,-46,36,-177,70,-413,227,20,122,-119,231,-3,61,-87,51,-19,32,17,122,-31,125,55,114,10,65,-28,67,-24,27,-32,-2,-2,27,-35,-30,-102,0,-167,-80,-163,-47,-271,-17,-174,-41,-150,-77,-209,-50,-267,-28,-678,-242,-644,21,-285,-94,-156,-9,-665,-105,-15,9,-52,432,84,473,60,148,-74,263,-55,49,-105,223,17,178,-140,91,-97,318,-96,69,-9,-24]},"nardo":{"km":44,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-403,-15,-6,23,-35,-6,-46,53,-69,114,-103,314,-219,445,-94,289,-107,103,-34,62,-153,720,-13,258,-164,415,44,372,26,66,-56,347,-89,-17,-88,147,-46,-33,-28,-82,-10,22,-25,2,58,74,3,83,-238,148,-248,222,-45,92,-37,213,-228,359,-184,487,-73,86,-434,333,-68,90,-54,123,-24,127,0,244,31,105,74,129,139,146,397,262,137,139,127,62,17,148,28,44,-134,312,-249,166,-67,93,-207,723,-6,117,41,322,-16,89,-2063,6044,-132,171,-986,812,-73,-20,-79,22,-231,-300,-133,-87,-1,-53,42,-56,-150,-241,-36,-100,-205,-179,-91,-41,-33,19]},"brindisi-airport":{"km":50,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-390,-7,-35,-22,-33,21,-81,-3,-276,-92,-82,-63,-45,-226,-433,-726,-540,-199,-60,5,-184,73,-396,-85,-460,-193,-146,-96,-22,8,-659,1758,-221,293,-90,63,-338,136,-117,101,-145,28,-189,96,-123,20,-69,-13,7,19,-46,54,-50,-9,-212,-344,-376,-473,-250,-436,-272,-383,-459,-933,-283,-621,-109,-161,-208,-176,-69,-91,-28,-91,-32,-264,-39,-105,-341,-579,-217,-480,-294,-460,-202,-473,-276,-498,-477,-1083,-162,-324,-141,-424,-230,-426,-116,-370,-248,-468,-44,-55,-104,-53,-1112,-207,-220,-150,-114,-158,-37,-100,-228,-1003,-53,-103,-76,-92,-234,-155,4,-53,56,-97,114,-116,484,-366,48,25,290,365,17,-9,13,16,164,-54,168,67,74,-48]},"bari-airport":{"km":167,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-390,-7,-35,-22,-33,21,-81,-3,-276,-92,-82,-63,-45,-226,-433,-726,-540,-199,-60,5,-184,73,-396,-85,-460,-193,-146,-96,-22,8,-659,1758,-221,293,-90,63,-338,136,-117,101,-145,28,-189,96,-123,20,-69,-13,7,19,-38,49,-52,1,-218,-349,-376,-473,-250,-436,-254,-352,-477,-964,-283,-621,-109,-161,-208,-176,-69,-91,-28,-91,-32,-264,-39,-105,-341,-579,-217,-480,-294,-460,-202,-473,-276,-498,-477,-1083,-162,-324,-141,-424,-230,-426,-116,-370,-223,-428,-69,-95,-81,-46,-1108,-204,-106,-49,-141,-111,-89,-112,-57,-128,-227,-1004,-70,-135,-140,-136,-495,-283,-183,-176,-96,-64,-291,-91,-477,-249,-540,-167,-92,-45,-2698,-2066,-315,-297,-132,-52,-282,-51,-879,-229,-97,-45,-2069,-1633,-1090,-327,-1988,-638,-2136,-1173,-959,-219,-1040,-742,-1585,-826,-408,-125,-318,-124,-291,-187,-108,-49,-269,-87,-215,-35,-2400,-76,-206,-62,-874,-370,-93,-82,-363,-444,-235,-298,-65,-108,-1292,-3269,-130,-233,-190,-192,-1896,-1316,-149,-152,-55,-128,-14,-135,90,-639,-39,-140,-90,-124,-1070,-753,-165,-31,-599,34,-95,-19,-104,-55,-90,-94,-474,-793,-256,-199,-485,-619,-503,-361,-953,-353,-372,-42,-133,-37,-1461,-857,-218,-22,-413,91,-114,-17,-124,-56,-187,-165,-54,-81,-153,-760,-91,-153,-138,-111,-549,-278,-1409,-289,-129,-10,-228,26,-264,-50,-228,-54,-287,-167,-911,-247,-626,-78,-842,-423,-153,-39,-139,5,-909,232,-109,82,-209,283,-85,55,-81,25,-1252,-33,-257,-31,-995,-332,-139,-91,-127,-145,-82,-220,-37,-164,-9,-156,23,-116,84,-192,22,-98,-42,-346,146,-1,13,-15,-150,-79,-89,-15,-79,23,-195,109,-348,23,-106,22,-93,-6,-41,-30,-45,-136,-136,-277,-241,-156,-174,3,-221,-32,-22,-17,-19,-128,-26,-11,-305,123,-59,2,-33,33,-19,1,-16,-37,-71,27]},"polignano":{"km":120,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-390,-7,-35,-22,-33,21,-81,-3,-276,-92,-82,-63,-45,-226,-433,-726,-540,-199,-60,5,-184,73,-396,-85,-460,-193,-146,-96,-22,8,-659,1758,-221,293,-90,63,-338,136,-117,101,-145,28,-189,96,-123,20,-69,-13,7,19,-38,49,-52,1,-218,-349,-376,-473,-250,-436,-254,-352,-477,-964,-283,-621,-109,-161,-208,-176,-69,-91,-28,-91,-32,-264,-39,-105,-341,-579,-217,-480,-294,-460,-202,-473,-276,-498,-477,-1083,-162,-324,-141,-424,-230,-426,-116,-370,-223,-428,-69,-95,-81,-46,-1108,-204,-106,-49,-141,-111,-89,-112,-54,-118,-230,-1014,-59,-120,-76,-92,-106,-78,-464,-264,-183,-176,-96,-64,-291,-91,-477,-249,-540,-167,-92,-45,-2698,-2066,-315,-297,-132,-52,-282,-51,-879,-229,-97,-45,-2069,-1633,-1090,-327,-1988,-638,-2136,-1173,-959,-219,-1040,-742,-1585,-826,-408,-125,-318,-124,-291,-187,-108,-49,-269,-87,-215,-35,-2400,-76,-206,-62,-874,-370,-93,-82,-363,-444,-235,-298,-65,-108,-1292,-3269,-130,-233,-190,-192,-1980,-1386,-88,-123,-43,-147,3,-138,86,-543,-20,-124,-68,-126,-111,-100,-988,-695,-163,-36,-587,25,-40,-73,85,-97,8,-66,85,-191,22,19]},"monopoli":{"km":111,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-390,-7,-35,-22,-33,21,-81,-3,-276,-92,-82,-63,-45,-226,-433,-726,-540,-199,-60,5,-184,73,-396,-85,-460,-193,-146,-96,-22,8,-659,1758,-221,293,-90,63,-338,136,-117,101,-145,28,-189,96,-123,20,-69,-13,7,19,-38,49,-52,1,-218,-349,-376,-473,-250,-436,-254,-352,-477,-964,-283,-621,-109,-161,-208,-176,-69,-91,-28,-91,-32,-264,-39,-105,-341,-579,-217,-480,-294,-460,-202,-473,-276,-498,-477,-1083,-162,-324,-141,-424,-230,-426,-116,-370,-223,-428,-69,-95,-81,-46,-1108,-204,-106,-49,-141,-111,-89,-112,-54,-118,-230,-1014,-59,-120,-76,-92,-106,-78,-464,-264,-183,-176,-96,-64,-291,-91,-477,-249,-540,-167,-92,-45,-2698,-2066,-315,-297,-132,-52,-282,-51,-879,-229,-97,-45,-2069,-1633,-1090,-327,-1988,-638,-2136,-1173,-959,-219,-1040,-742,-1585,-826,-408,-125,-318,-124,-291,-187,-108,-49,-269,-87,-215,-35,-2400,-76,-206,-62,-874,-370,-93,-82,-363,-444,-235,-298,-65,-108,-1358,-3407,-112,-154,-142,-133,-804,-564,80,-42,259,-401,12,-76,36,-24,64,-129,61,-22,-48,-115,26,-7]},"torre-orso":{"km":41,"d":[72987,49439,-49,-37,-2,36,211,178,-8,209,272,13,432,295,178,99,136,120,77,175,305,376,130,299,50,212,-29,21,-71,-2,-53,41,52,97,40,16,35,80,-112,284,-97,150,-105,51,-15,95,-73,64,-52,114,-370,349,-152,301,-113,102,100,157,41,117,5,90,-77,225,30,152,-128,85,-43,4,-17,36,-207,171,80,-46,69,25,200,228,123,459,-1,121,-32,95,-59,82,-311,281,-58,65,-21,28,-2,2,-21,30,-32,-1,-6,-25,19,-16,22,-2,7,1,45,3,13,0,58,-15,36,5,327,228,473,201,188,101,63,56,21,81,-79,280,99,69,314,120,549,365,271,158,145,62,319,265,26,41,32,-1,86,54,554,747,170,259,461,311,330,-30,133,37,187,119,232,239,134,89,174,164,79,23,67,-5,330,-150,163,205,65,36,164,15,834,268,168,26,88,-13,243,-146,297,-37,295,-96,322,-69,61,18,84,194,337,79,102,79,74,-13,-33,-138,41,11]},"grotta-poesia":{"km":33,"d":[72987,49439,-49,-37,-2,36,211,178,-8,209,272,13,432,295,195,111,119,108,77,175,305,376,130,299,50,221,476,812,136,145,-29,48,-241,150,-67,100,-12,103,13,130,54,114,155,150,111,58,151,19,363,-48,491,122,539,206,66,7,73,237,113,128,47,144,131,284,379,572,39,130,7,125,68,164,92,163,142,186,371,703,460,-165,29,-15,-7,-24,125,-46,243,220,120,-89,46,-9,165,89,359,131,265,393,93,242,376,521,450,358,-10,38,50,115,253,307,22,-15,53,138,62,4,20,111,55,-36,46,86,43,-25,69,108,49,279,35,97,208,3,115,-75,153,-12,18,54,38,11]},"otranto":{"km":65,"d":[72987,49439,-49,-37,-2,36,211,178,-8,209,272,13,432,295,178,99,136,120,77,175,305,376,130,299,50,212,-29,21,-71,-2,-53,41,52,97,40,16,35,80,-112,284,-97,150,-105,51,-15,95,-73,64,-52,114,-370,349,-152,301,-113,102,100,157,41,117,5,90,-77,225,30,152,-128,85,-43,4,-17,36,-207,171,80,-46,69,25,200,228,123,459,2,102,-26,95,-68,101,-311,281,-79,93,-245,411,-205,473,-309,551,-131,112,-40,15,-34,9,-12,2,-5,0,-52,-13,19,-38,32,4,2,4,13,43,15,38,138,431,2,268,607,1876,202,290,115,299,169,189,70,114,33,116,12,225,28,125,888,1911,52,154,80,425,81,134,187,179,71,113,941,2093,35,159,121,191,251,533,107,113,1112,885,58,72,2134,-313,187,18,282,99,142,-6,143,-65,275,-248,119,-66,37,-11,843,-204,109,-26,43,6,-3,31,-24,6,-14,-18,-41,-54,-58,-73,3,-17,97,-4,121,79,1142,-276,671,-198,142,-5,281,-65,26,-23,23,30,75,35,14,35,28,5,58,65,85,272,34,56,55,46,146,59,-61,-86,3,-36,226,-225,-75,-38,21,-38]},"leuca":{"km":99,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-403,-15,-6,23,-35,-6,-46,53,-69,114,-103,314,-219,445,-94,289,-107,103,-34,62,-153,720,-13,258,-164,415,44,372,26,66,-56,347,-89,-17,-88,147,-46,-33,-28,-82,-10,22,-25,2,58,74,3,83,-238,148,-248,222,-45,92,-37,213,-228,359,-184,487,-73,86,-415,314,-78,96,-54,109,-33,154,0,244,31,105,74,129,139,146,397,262,137,139,127,62,16,143,28,53,-133,308,-249,166,-67,93,-207,723,-6,117,41,322,-16,89,-2046,6005,-65,118,-84,92,-1073,882,-97,132,-45,130,-75,507,19,163,150,654,1,102,-25,113,-71,137,-870,1293,-17,150,85,263,-30,145,-705,739,-65,133,-3,152,115,361,206,536,20,206,-44,438,33,142,97,93,554,664,979,1179,74,112,51,41,230,99,1152,245,144,76,95,131,53,322,480,1131,86,139,178,133,1814,924,107,104,701,973,119,50,856,128,737,141,125,47,112,76,88,105,79,161,61,78,388,233,625,607,531,549,287,890,1111,1533,1002,736,1005,348,21,76,66,40,-149,493,87,549,152,-62,-1,-42]},"porto-cesareo":{"km":41,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-403,-15,-6,23,-35,-6,-46,53,-69,114,-103,314,-219,445,-94,289,-107,103,-34,62,-153,720,-13,258,-164,415,44,372,26,66,-56,347,-89,-17,-88,147,-46,-33,-28,-82,-10,22,-25,2,58,74,3,83,-238,148,-258,237,-35,77,-44,229,-221,343,-162,444,-95,129,-99,70,-77,0,-63,52,-1164,-219,24,55,-81,371,-78,125,-107,264,-73,93,-49,25,-77,292,-26,41,-22,-17,-68,84,-14,82,30,100,-265,163,-102,41,-6,26,-115,69,-165,155,-163,115,-149,31,-324,197,-367,13,-428,205,-273,6,-501,118,-246,185,-356,402,-159,118,-298,53,-161,-15,-116,45,-193,185,-101,149,-30,110,-627,122,-2101,957,-350,110,-355,199,-23,-3,-26,-40,-279,158,31,55,19,-10,46,42]},"punta-prosciutto":{"km":57,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-403,-15,-6,23,-35,-6,-46,53,-69,114,-103,314,-219,445,-94,289,-107,103,-34,62,-153,720,-13,258,-164,415,44,372,26,66,-56,347,-89,-17,-88,147,-46,-33,-28,-82,-10,22,-25,2,58,74,3,83,-238,148,-248,222,-45,92,-44,229,-209,320,-126,305,-59,-47,53,-69,-160,-81,-712,-637,-87,-37,-173,-26,-77,-39,-189,-253,-39,13,-1186,-247,-107,-46,-14,18,-25,-13,-34,19,-80,-27,-80,90,-269,176,-491,426,-100,60,6,16,-42,21,10,27,-36,27,-138,13,-234,58,-430,145,-165,108,-148,126,-150,72,-404,143,-58,95,-34,202,-63,127,-579,604,-480,272,-60,65,-153,63,-178,128,-60,-33,-184,-13,31,42,-91,34,-168,16,-127,49,-502,133,-44,-5,-57,32,-686,170,-778,223,-1926,1091,-27,-6,-188,400,-2149,-996,-122,169,-53,31,-642,-21,-335,-93,-349,30,-88,-60,-47,-69,-166,-97,-117,-37,25,131,-9,53,101,109,189,5,71,250,-35,601,-17,148,-27,-2]},"santa-maria-bagno":{"km":49,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-403,-15,-6,23,-35,-6,-46,53,-69,114,-103,314,-219,445,-94,289,-107,103,-34,62,-153,720,-13,258,-164,415,44,372,26,66,-56,347,-89,-17,-88,147,-46,-33,-28,-82,-10,22,-25,2,58,74,3,83,-238,148,-248,222,-45,92,-37,213,-228,359,-184,487,-73,86,-434,333,-68,90,-54,123,-24,127,0,244,31,105,74,129,139,146,397,262,137,139,127,62,17,148,28,44,-134,312,-249,166,-67,93,-207,723,-6,117,41,322,-16,89,-2063,6044,-132,171,-1073,882,-80,102,-55,126,-78,443,-1,146,53,321,-36,10,-28,-33,-150,171,-214,152,-328,173,-284,84,-172,12,-74,-30,-35,7,-392,-94,-65,5,-30,-34,-99,-27,12,47,-28,61,-138,104,-98,119,-25,1,-28,-28,-36,-105]},"gallipoli":{"km":56,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-403,-15,-6,23,-35,-6,-46,53,-69,114,-103,314,-219,445,-94,289,-107,103,-34,62,-153,720,-13,258,-164,415,44,372,26,66,-56,347,-89,-17,-88,147,-46,-33,-28,-82,-10,22,-25,2,58,74,3,83,-238,148,-248,222,-45,92,-37,213,-228,359,-184,487,-73,86,-434,333,-68,90,-54,123,-24,127,0,244,31,105,74,129,139,146,397,262,137,139,127,62,17,148,28,44,-134,312,-249,166,-67,93,-207,723,-6,117,41,322,-16,89,-2046,6005,-65,118,-84,92,-1073,882,-112,162,-93,454,-12,153,19,163,150,654,1,102,-25,113,-71,137,-870,1293,-17,150,85,263,-30,145,-688,718,-54,79,-38,158,41,230,-48,8,-40,-81,-268,89,-45,-12,-386,386,-71,107,-235,58,-141,72,-129,6]},"torre-sg":{"km":82,"d":[72987,49439,-49,-37,-5,107,106,81,-7,185,58,49,-403,-15,-6,23,-35,-6,-46,53,-69,114,-103,314,-219,445,-94,289,-107,103,-34,62,-153,720,-13,258,-164,415,44,372,26,66,-56,347,-89,-17,-88,147,-46,-33,-28,-82,-10,22,-25,2,58,74,3,83,-238,148,-248,222,-45,92,-37,213,-228,359,-184,487,-73,86,-415,314,-78,96,-54,109,-33,154,0,244,31,105,74,129,139,146,397,262,137,139,127,62,16,143,28,53,-133,308,-249,166,-67,93,-207,723,-6,117,41,322,-16,89,-2046,6005,-65,118,-84,92,-1073,882,-97,132,-45,130,-75,507,19,163,150,654,1,102,-25,113,-71,137,-870,1293,-17,150,85,263,-30,145,-688,718,-64,100,-26,100,1,86,37,132,295,819,13,172,-44,438,16,111,1306,1555,415,524,51,41,230,99,1152,245,127,62,112,145,53,322,491,1154,114,157,139,92,1569,793,41,25,2,40,52,35,-5,232,154,519,-19,73,-36,54,-54,-4,-556,873,-710,421,-63,88,-196,425,-358,189,-44,-52,-27,12,17,74,-31,152,6,52]},"det":[0.6375,0.452379,0.141667,0.131352],"outer":[-0.604167,-0.35705,1.953125,1.382813],"near":[0.708333,0.471564,0.045833,0.04655],"base":[0,0,1,0.953386]};
  var box = document.getElementById('driveMap');
  if (!box || !window.D) return;
  var lang = function () { return window.mmLang || window.PAGE_LANG || 'en'; };
  var T = {
    all: {en: 'Show all places', it: 'Mostra tutti i luoghi', de: 'Alle Orte zeigen', fr: 'Voir tous les lieux'},
    more: {en: 'Read more', it: 'Scopri di più', de: 'Mehr lesen', fr: 'En savoir plus'},
    way: {en: 'Directions', it: 'Indicazioni', de: 'Route', fr: 'Itinéraire'},
    car: {en: 'by car', it: 'in auto', de: 'mit dem Auto', fr: 'en voiture'},
    foot: {en: 'on foot', it: 'a piedi', de: 'zu Fuß', fr: 'à pied'},
    house: {en: 'Our house', it: 'La nostra casa', de: 'Unser Haus', fr: 'Notre maison'},
    close: {en: 'Close', it: 'Chiudi', de: 'Schließen', fr: 'Fermer'},
    min: {en: 'min', it: 'min', de: 'Min.', fr: 'min'}
  };
  var NAME = {
    'torre-chianca': T.house,
    'spiaggia-torre-chianca': {en: 'Our beach', it: 'La nostra spiaggia', de: 'Unser Strand', fr: 'Notre plage'},
    'brindisi-airport': {en: 'Brindisi Airport', it: 'Aeroporto di Brindisi', de: 'Flughafen Brindisi', fr: 'Aéroport de Brindisi'},
    'bari-airport': {en: 'Bari Airport', it: 'Aeroporto di Bari', de: 'Flughafen Bari', fr: 'Aéroport de Bari'}
  };
  // Groups for the filter buttons
  var GROUP = {
    'spiaggia-torre-chianca': 'adriatic', lecce: 'city', nardo: 'city', ostuni: 'city', alberobello: 'city',
    'grotta-poesia': 'adriatic', 'torre-orso': 'adriatic', otranto: 'adriatic', monopoli: 'adriatic', polignano: 'adriatic',
    'santa-maria-bagno': 'ionian', gallipoli: 'ionian', 'porto-cesareo': 'ionian', 'punta-prosciutto': 'ionian', 'torre-sg': 'ionian',
    leuca: 'adriatic ionian', 'brindisi-airport': 'airport', 'bari-airport': 'airport'
  };
  // Who keeps their label when there is no room for all
  var RANK = ['torre-chianca', 'lecce', 'otranto', 'gallipoli', 'leuca', 'ostuni', 'polignano', 'alberobello', 'brindisi-airport',
    'bari-airport', 'porto-cesareo', 'monopoli', 'torre-orso', 'nardo', 'punta-prosciutto', 'torre-sg', 'grotta-poesia', 'santa-maria-bagno', 'spiaggia-torre-chianca'];

  var tr = function (o) { return o[lang()] || o.en; };
  var nameOf = function (id) { return NAME[id] ? tr(NAME[id]) : D[id].name; };
  var minutes = function (id) { return parseInt(D[id].dist.en, 10) || 0; };
  var isWalk = function (id) { return id === 'spiaggia-torre-chianca'; };
  var el = function (tag, cls, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
  var $ = function (s) { return box.querySelector(s); };
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var small = window.matchMedia('(max-width:860px)');

  // Unpack the roads
  var home = [MAP.home[0] / 1e5, MAP.home[1] / 1e5], P = {}, IDS = [];
  Object.keys(GROUP).forEach(function (id) {
    var d = MAP[id].d, x = 0, y = 0, pts = [], len = [0];
    for (var i = 0; i < d.length; i += 2) {
      x += d[i]; y += d[i + 1]; pts.push([x / 1e5, y / 1e5]);
      var n = pts.length - 1;
      if (n) len.push(len[n - 1] + Math.hypot(pts[n][0] - pts[n - 1][0], pts[n][1] - pts[n - 1][1]));
    }
    P[id] = {pts: pts, len: len, total: len[len.length - 1], at: pts[pts.length - 1], km: MAP[id].km};
    IDS.push(id);
  });
  P['torre-chianca'] = {at: home};
  IDS.sort(function (a, b) { return (isWalk(a) ? 0 : minutes(a)) - (isWalk(b) ? 0 : minutes(b)); });

  function along(p, s) {                       // the point at distance s on a road
    s = Math.max(0, Math.min(p.total, s));
    var lo = 0, hi = p.len.length - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (p.len[m] <= s) lo = m; else hi = m; }
    var k = (s - p.len[lo]) / ((p.len[hi] - p.len[lo]) || 1), a = p.pts[lo], b = p.pts[hi];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, lo];
  }

  // Pins
  var pinBox = $('.dm-pins'), pins = {};
  RANK.forEach(function (id) {
    var a = el('div', 'dm-pin' + (id === 'torre-chianca' ? ' home' : GROUP[id] === 'airport' ? ' air' : ''), pinBox);
    a.innerHTML = '<i></i><b></b>';
    if (id === 'torre-chianca') a.firstChild.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 11.5 12 4l9 7.5M6 10v9.5h12V10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    pins[id] = {el: a, label: a.lastChild, at: P[id].at};
  });

  // The row of photos under the map
  var strip = document.getElementById('driveStrip'), tiles = {};
  IDS.forEach(function (id) {
    var b = el('button', 'dm-tile', strip); b.type = 'button';
    b.innerHTML = '<img alt="" width="288" height="216" loading="lazy" decoding="async"><b></b><span></span>';
    b.firstChild.src = 'img/places/' + D[id].photo + '-s.webp';
    b.addEventListener('click', function () { go(id); });
    tiles[id] = b;
  });

  var pics = [], canvas = $('canvas'), ctx = canvas.getContext('2d'), card = $('.dm-card'), allBtn = $('.dm-all');
  var W = 0, H = 0, dpr = 1, cam = null, picked = null, prog = 0, run = null, filter = 'all', raf = 0, loaded = false;

  // Four pictures on top of each other, from the wide view to the village
  [['outer', 1500, 'outer', 'outer'], ['base', 1800, 'base-3200', 'base-1800'], ['det', 1100, 'det-1800', 'det-1100'], ['near', 900, 'near', 'near']].forEach(function (a) {
    var o = {at: MAP[a[0]], w: a[1], big: a[2], small: a[3], img: el('img', '', $('.dm-world'))};
    o.img.alt = ''; o.img.decoding = 'async'; o.img.width = o.w; o.img.height = Math.round(o.w * o.at[3] / o.at[2]);
    pics.push(o);
  });

  function pad() {
    var open = !card.hidden;
    if (small.matches) return {t: open ? 80 : 34, r: 30, l: 30, b: open ? card.offsetHeight + 34 : 60};
    return {t: open ? 92 : 60, b: 60, l: 60, r: open ? card.offsetWidth + 70 : 60};
  }
  function fit(pts, max) {
    var x0 = 9, y0 = 9, x1 = -9, y1 = -9, p = pad();
    pts.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    var s = Math.min((W - p.l - p.r) / (x1 - x0 || 1e-6), (H - p.t - p.b) / (y1 - y0 || 1e-6), max || 14000);
    return {s: s, x: (x0 + x1) / 2 - (p.l - p.r) / 2 / s, y: (y0 + y1) / 2 - (p.t - p.b) / 2 / s};
  }
  function overview() {
    return fit(RANK.filter(shown).map(function (id) { return P[id].at; }));
  }
  function shown(id) { return id === 'torre-chianca' || filter === 'all' || GROUP[id].indexOf(filter) > -1 || id === picked; }
  function hidden(id) { return !shown(id) || (isWalk(id) && id !== picked && Math.hypot(X(P[id].at) - X(home), Y(P[id].at) - Y(home)) < 30); }
  function target() {
    if (!picked) return overview();
    if (picked === 'torre-chianca') return fit([home], 9000);
    return isWalk(picked) ? fit(P[picked].pts, 30000) : fit(P[picked].pts);
  }
  // Zooming looks even when the logarithm of the scale moves evenly
  function mix(a, b, k) {
    var s = Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * k);
    var j = Math.abs(b.s - a.s) < 1 ? k : (1 / a.s - 1 / s) / (1 / a.s - 1 / b.s);
    return {s: s, x: a.x + (b.x - a.x) * j, y: a.y + (b.y - a.y) * j};
  }
  var ease = function (k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
  var X = function (q) { return (q[0] - cam.x) * cam.s + W / 2; }, Y = function (q) { return (q[1] - cam.y) * cam.s + H / 2; };

  function draw() {
    if (!cam) return;
    pics.forEach(function (o) {                // each picture is its own layer at full size, so zooming in stays sharp
      var k = o.at[2] * cam.s / o.w, x = X(o.at), y = Y(o.at), out = x > W || y > H || x + o.at[2] * cam.s < 0 || y + o.at[3] * cam.s < 0;
      o.img.style.visibility = out ? 'hidden' : '';
      o.img.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0) scale(' + k.toFixed(5) + ')';
    });
    for (var id in pins) pins[id].el.style.transform = 'translate3d(' + X(pins[id].at).toFixed(1) + 'px,' + Y(pins[id].at).toFixed(1) + 'px,0)';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (!picked || !P[picked].pts) return;
    var p = P[picked], s = p.total * prog, c = along(p, s), n = p.pts.length, walk = isWalk(picked), i;
    ctx.lineJoin = ctx.lineCap = 'round';
    function line(col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
    function path(from, to, first, last) {
      ctx.beginPath(); if (first) ctx.moveTo(X(first), Y(first));
      for (i = from; i <= to; i++) ctx[i === from && !first ? 'moveTo' : 'lineTo'](X(p.pts[i]), Y(p.pts[i]));
      if (last) ctx.lineTo(X(last), Y(last));
    }
    if (walk) ctx.setLineDash([1, 9]);
    path(0, n - 1); if (!walk) line('rgba(6,10,20,.75)', 7); line('rgba(245,239,230,.62)', walk ? 4 : 2.5);
    if (prog > 0) { path(0, c[2], null, c); if (!walk) line('rgba(217,167,78,.28)', 11); line('#F0BC5E', walk ? 5 : 4); }
    ctx.setLineDash([]);
    if (prog < 1 || walk) {
      var look = Math.max(10 / cam.s, p.total * .004), a = along(p, s - look), b = along(p, s + look);
      ctx.save(); ctx.translate(X(c), Y(c)); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      (walk ? walker : car)(s * cam.s); ctx.restore();
    } else {
      // Parked: the car waits just before the place
      var q = along(p, p.total - 34 / cam.s), r = along(p, p.total - 20 / cam.s);
      ctx.save(); ctx.translate(X(q), Y(q)); ctx.rotate(Math.atan2(r[1] - q[1], r[0] - q[0])); car(); ctx.restore();
    }
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function car() {                             // seen from above, driving to the right
    var k = small.matches ? .92 : 1.12; ctx.scale(k, k);
    if (prog < 1) {
      var g = ctx.createLinearGradient(14, 0, 64, 0);
      g.addColorStop(0, 'rgba(255,232,170,.6)'); g.addColorStop(1, 'rgba(255,232,170,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(62, -20); ctx.lineTo(62, 20); ctx.lineTo(14, 6); ctx.fill();
    }
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#F7F0E4'; rr(-16, -9, 32, 18, 7); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#1B2438'; rr(-10.5, -7, 19, 14, 4); ctx.fill();     // windows
    ctx.fillStyle = '#FFFBF3'; rr(-7, -6, 10.5, 12, 3); ctx.fill();      // roof
    ctx.fillStyle = '#D9A74E'; ctx.fillRect(-7, -1.4, 10.5, 2.8);        // gold stripe
    ctx.fillStyle = '#FFE9B0'; ctx.fillRect(14, -7, 2, 3.4); ctx.fillRect(14, 3.6, 2, 3.4);
    ctx.fillStyle = '#E4553F'; ctx.fillRect(-16, -7, 1.8, 3.4); ctx.fillRect(-16, 3.6, 1.8, 3.4);
  }
  function walker(d) {                         // a person seen from above
    var step = prog < 1 ? Math.sin(d / 3) * 4 : 0;
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 8;
    ctx.fillStyle = '#1B2438'; rr(-3 + step, -6, 9, 4, 2); ctx.fill(); rr(-3 - step, 2, 9, 4, 2); ctx.fill();
    ctx.fillStyle = '#F7F0E4'; rr(-4, -9, 8, 18, 4); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.fillStyle = '#D9A74E'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
  }

  // Show as many place names as fit without touching each other
  function names() {
    if (!cam) return;
    var taken = [], order = RANK.slice();
    if (picked) order.sort(function (a, b) { return (b === picked) - (a === picked); });
    if (!card.hidden) taken.push([card.offsetLeft - 4, card.offsetTop - 4, card.offsetLeft + card.offsetWidth, card.offsetTop + card.offsetHeight]);
    if (!allBtn.hidden) taken.push([allBtn.offsetLeft, allBtn.offsetTop, allBtn.offsetLeft + allBtn.offsetWidth, allBtn.offsetTop + allBtn.offsetHeight]);
    var hit = function (r) { return r[0] < 4 || r[1] < 4 || r[2] > W - 4 || r[3] > H - 4 || taken.some(function (t) { return r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]; }); };
    order.forEach(function (id) { if (!hidden(id)) { var x = X(pins[id].at), y = Y(pins[id].at), r = id === picked ? 30 : id === 'torre-chianca' ? 16 : 7; if (id !== picked) taken.push([x - r, y - r, x + r, y + r, id]); } });
    order.forEach(function (id) {
      var o = pins[id], x = X(o.at), y = Y(o.at), w = o.label.offsetWidth, h = o.label.offsetHeight, ok = false;
      o.el.classList.toggle('off', hidden(id)); o.el.classList.toggle('on', id === picked);
      o.label.style.visibility = 'hidden';
      if (hidden(id)) return;
      var g = id === 'torre-chianca' ? 20 : id === picked && P[id].pts ? 34 : 12;
      var own = taken.filter(function (t) { return t[4] === id; })[0]; if (own) taken.splice(taken.indexOf(own), 1);
      [[g, -h / 2], [-g - w, -h / 2], [-w / 2, -g - h + 4], [-w / 2, g - 4]].some(function (d) {
        var r = [x + d[0], y + d[1], x + d[0] + w, y + d[1] + h];
        if (hit(r)) return false;
        o.label.style.left = d[0] + 'px'; o.label.style.top = d[1] + 'px'; taken.push(r); return ok = true;
      });
      if (own) taken.push(own);
      if (ok) o.label.style.visibility = '';
    });
  }

  function frame(now) {
    raf = 0; if (!run) return;
    var t = now - run.t0, k = Math.min(1, t / run.ms), done = k >= 1;
    if (run.drive) {
      prog = ease(Math.max(0, Math.min(1, (t - 500) / (run.ms - 700))));
      var c = along(P[picked], P[picked].total * prog), near = {s: Math.min(14000, run.to.s * run.zoom), x: 0, y: 0}, p = pad();
      near.x = c[0] - (p.l - p.r) / 2 / near.s; near.y = c[1] - (p.t - p.b) / 2 / near.s;
      var bump = Math.pow(Math.sin(Math.PI * Math.min(1, k)), 1.4) * .8;
      cam = mix(mix(run.from, run.to, ease(Math.min(1, t / 1300))), near, bump);
      count(prog);
    } else cam = mix(run.from, run.to, ease(k));
    if (done) { cam = run.to; prog = 1; run = null; box.classList.remove('moving'); if (picked) count(1); }
    draw(); if (done) names(); else raf = requestAnimationFrame(frame);
  }
  function move(drive) {
    var to = target();
    if (still.matches || !cam) { cam = to; prog = 1; run = null; count(1); draw(); names(); return; }
    var min = drive ? minutes(picked) : 0;
    run = {t0: performance.now(), from: cam, to: to, drive: drive, zoom: isWalk(picked || '') ? 1 : 2.1, ms: drive ? (isWalk(picked) ? 3000 : 3000 + min * 20) : 900};
    prog = drive ? 0 : prog; box.classList.add('moving'); names();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  var time = $('.dm-time');
  function count(k) {
    if (!picked || !P[picked].pts) { time.textContent = ''; return; }
    var walk = isWalk(picked), full = walk ? 400 : minutes(picked);
    time.innerHTML = '<b>' + Math.round(full * k) + ' ' + (walk ? 'm' : tr(T.min)) + '</b> ' + tr(walk ? T.foot : T.car) + (walk ? '' : ' · ' + P[picked].km + ' km');
  }
  function fill() {
    var d = D[picked], img = $('.dm-photo img');
    img.src = 'img/places/' + d.photo + '.webp'; img.alt = nameOf(picked);
    $('.dm-name').textContent = nameOf(picked); $('.dm-desc').textContent = tr(d.desc);
    $('.dm-more').textContent = tr(T.more);
    var a = $('.dm-way'); a.textContent = tr(T.way); a.hidden = !P[picked].pts;
    a.href = 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent('Torre Chianca, Lecce') + '&destination=' +
      encodeURIComponent(isWalk(picked) ? 'Spiaggia di Torre Chianca, Lecce' : (/airport/.test(picked) ? NAME[picked].it : d.name) + ', Puglia') + (isWalk(picked) ? '&travelmode=walking' : '&travelmode=driving');
  }
  function texts() {
    for (var id in pins) pins[id].label.textContent = nameOf(id);
    IDS.forEach(function (id) {
      tiles[id].children[1].textContent = nameOf(id);
      tiles[id].children[2].textContent = isWalk(id) ? '400 m ' + tr(T.foot) : minutes(id) + ' ' + tr(T.min);
    });
    allBtn.textContent = tr(T.all); $('.dm-close').setAttribute('aria-label', tr(T.close));
    if (picked) { fill(); count(run ? prog : 1); }
  }

  function go(id, quiet) {
    load(); picked = id; prog = 0;
    var fresh = card.hidden; card.hidden = false; allBtn.hidden = false; fill(); count(0);
    if (fresh) { card.classList.remove('in'); void card.offsetWidth; } card.classList.add('in');
    for (var k in tiles) { tiles[k].classList.toggle('on', k === id); tiles[k].setAttribute('aria-pressed', k === id); }
    if (tiles[id]) strip.scrollTo({left: tiles[id].offsetLeft - strip.offsetLeft - (strip.clientWidth - tiles[id].offsetWidth) / 2, behavior: still.matches ? 'auto' : 'smooth'});
    if (!quiet) {                              // on a phone the map can be out of sight above the photo row
      var r = box.getBoundingClientRect(), top = small.matches ? 68 : 80;
      if (r.top < top || r.bottom > innerHeight + 40) window.scrollTo({top: scrollY + r.top - top, behavior: still.matches ? 'auto' : 'smooth'});
    }
    move(!!P[id].pts);
  }
  function all() {
    picked = null; card.hidden = true; allBtn.hidden = true;
    for (var k in tiles) { tiles[k].classList.remove('on'); tiles[k].setAttribute('aria-pressed', 'false'); }
    move(false);
  }
  function load() {                            // the pictures wait until the map is close
    if (loaded) return; loaded = true;
    var big = Math.max(W, H) * dpr > 1100;
    pics.forEach(function (o) { o.img.src = 'img/places/' + (big ? o.big : o.small) + '.webp'; });
  }
  function size() {
    var w = box.clientWidth, h = box.clientHeight; if (!w || (w === W && h === H)) return;
    W = w; H = h; dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    if (run) { run.to = target(); return; }
    cam = target(); draw(); names();
  }

  function nearest(e) {
    var r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null, d = 30;
    RANK.forEach(function (id) {
      if (hidden(id)) return;
      var o = pins[id], q = Math.hypot(X(o.at) - x, Y(o.at) - y), b = o.label.getBoundingClientRect();
      if (o.label.style.visibility !== 'hidden' && e.clientX >= b.left - 4 && e.clientX <= b.right + 4 && e.clientY >= b.top - 6 && e.clientY <= b.bottom + 6) q = 0;
      if (q < d) { d = q; best = id; }
    });
    return best;
  }
  canvas.addEventListener('click', function (e) { var id = nearest(e); if (id) go(id, true); });
  canvas.addEventListener('mousemove', function (e) { canvas.style.cursor = !run && nearest(e) ? 'pointer' : ''; });
  allBtn.addEventListener('click', all);
  $('.dm-close').addEventListener('click', all);
  $('.dm-more').addEventListener('click', function () { mmOpen(picked); });
  document.querySelectorAll('.map-tab').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.map-tab').forEach(function (o) { o.classList.toggle('active', o === b); o.setAttribute('aria-pressed', o === b); });
      filter = b.getAttribute('data-filter');
      IDS.forEach(function (id) { tiles[id].hidden = filter !== 'all' && GROUP[id].indexOf(filter) < 0; });
      strip.scrollLeft = 0; all();
    });
  });
  document.querySelectorAll('.dm-arrow').forEach(function (b) {
    b.addEventListener('click', function () { strip.scrollBy({left: +b.getAttribute('data-dir') * strip.clientWidth * .8, behavior: 'smooth'}); });
  });

  texts(); size();
  new ResizeObserver(size).observe(box);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (cam && !run) names(); });
  window.driveLang = texts;
  new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { load(); o.disconnect(); } }, {rootMargin: '900px'}).observe(box);
  // The first drive starts by itself, so people see what the map does
  new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); if (!picked) go('lecce', true); } }, {threshold: .6}).observe(box);
})();
