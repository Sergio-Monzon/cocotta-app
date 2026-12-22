# La lista curada de ingredientes

**Estado:** preparada por un equipo de agentes de IA (D-INGTEAM) y aprobada por el PO el 20/12/2026. La carga la migración `load-ingredients`, y una prueba comprueba que la base de datos es igual a este documento. Es de M3, tarea T4 (`odd/tasks/m3-recetas.md`, S4).

**Para qué sirve:** al elegir un ingrediente, la receta declara sola los alérgenos de «Contiene», y no se pueden quitar (D-ALLERGENLOCK). Si sobran, se cambia el ingrediente, por ejemplo a harina de maíz. Los de «Según la marca» solo avisan de mirar la etiqueta, en la fila de ese ingrediente, y no penalizan la receta (D-BRANDNOTE). La lista nunca dice que algo no tiene alérgenos, y todo se muestra como no verificado por Cocotta.

**Qué contiene:** 905 ingredientes de cocinas de todo el mundo, que se encuentran por 3.376 nombres. De ellos, 358 llevan algún alérgeno siempre y 417 pueden llevarlo según la marca. 313 no tienen ninguno en ninguna de las dos columnas.

## Las columnas

| Columna | Qué quiere decir |
| --- | --- |
| **Contiene** | El alérgeno está siempre, porque el alimento es ese o se hace con él. **Es lo que nadie podrá quitar de su receta** |
| **Según la marca** | Algún producto o versión habitual, en España o en América, lo lleva **como ingrediente**. Las trazas no cuentan |
| **—** | No se dice nada |
| **También se busca como** | Otros nombres, también de América. Cada nombre lleva a un solo ingrediente |

Para cambiar algo basta con decir la fila y el cambio, por ejemplo: «Morcilla: quita la leche». El cambio va en este documento y en una migración nueva, nunca en la que ya se aplicó, y las recetas guardadas lo recogen solas.

## Cómo se hizo

La prepararon diez agentes de IA (Claude Opus 5.5), el 20/12/2026. **No son profesionales:** ninguna nutricionista colegiada la ha revisado.

1. **Siete expertos en cocina** propusieron los ingredientes, sus nombres y de qué está hecho cada uno, sin opinar de alérgenos: España y Portugal; Italia, Francia y el resto de Europa; Japón y Corea; China y el sudeste asiático; India, Oriente Medio, el Magreb y África; América; y repostería, vegano y sin gluten.
2. **Dos nutricionistas** asignaron los alérgenos de todas las filas por separado, sin verse y sin ver los que tenía la lista anterior. Coincidieron en 1.348 de 1.476 asignaciones, el 91 %, y en ninguna fila una dijo «siempre» y la otra «nada».
3. **Un árbitro de seguridad alimentaria** resolvió las 128 diferencias y repasó también los acuerdos, porque las dos podían equivocarse igual. Cambió 54 asignaciones más: añadió 21, quitó 32 y pasó una a «Según la marca».

La lista es propia: no copia ninguna base de datos, así que no arrastra licencias. Las etiquetas de [Open Food Facts](https://world.openfoodfacts.org/), que rellenan voluntarios, y las fichas de fabricantes sirvieron para comprobar si algo es corriente o raro.

## Con qué criterios

- **Los 14 alérgenos** son los del anexo II del Reglamento (UE) 1169/2011, [leído en el BOE](https://www.boe.es/buscar/doc.php?id=DOUE-L-2011-82311) el 18/12/2026. Su [única modificación](https://www.boe.es/buscar/doc.php?id=DOUE-L-2024-81413), de 2024, trata de unos emulgentes y no cambia ninguna fila.
- **Una palabra que significa dos cosas con alérgenos distintos no lleva sola a ningún ingrediente.** «Castaña» es la nuez de Brasil en Perú y Bolivia, y por eso la fila se llama «Castaña europea». Igual con «chorizo», «tocineta» o «suero de leche». El buscador enseña las opciones y elige la persona.
- **«Manteca» no está como sinónimo.** En España es grasa de cerdo, y en Argentina, mantequilla, que lleva leche. Al escribirla, el buscador ofrece las dos con su nombre completo.
- **La avena lleva gluten,** también la certificada sin gluten, porque el anexo la nombra entre los cereales.
- **Los productos «sin gluten»** avisan de mirar la etiqueta si pueden llevar almidón de trigo purificado o avena. La leche sin lactosa sigue siendo leche.
- **Los piñones, las castañas y el coco no llevan ninguno.** El anexo cierra la lista de frutos de cáscara con ocho, y ninguno de los tres está. Una persona puede ser alérgica a ellos igualmente.
- **Sulfitos:** siempre en el vino, y según la marca en los vinagres. En el resto, solo si se añaden como conservante.
- **El huevo y la leche del vino no se avisan.** Se usan para aclararlo, y la ley solo obliga a decirlo si quedan restos. Ninguna de unas 390 etiquetas los declaraba.
- **Quesos:** algunos llevan lisozima, que sale del huevo. Se avisa donde hay etiquetas que la declaran, y no en el edam, el havarti ni la fontina.
- **«Vegetal» no es «vegano».** La nata y los quesos «vegetales» pueden llevar proteína de leche, así que esos nombres no llevan a las filas veganas.
- **Versiones con apellido,** como la hamburguesa de queso o la harina de sabores: no cuentan para la fila simple, porque el nombre ya avisa.

## Lo que no se ha podido comprobar

- Etiquetas físicas, una a una. Las muestras de algunos productos poco vendidos en España son muy pequeñas.
- En «Teriyaki», «Ponzu» y «Salsa bulgogi» el gluten va siempre, aunque en Estados Unidos hay marcas sin trigo.
- Moluscos en el sazonador para paella, trigo en la pasta de achiote y soja en la carne picada: quedan «Según la marca» por la duda.

## La lista

### Verduras y hortalizas (85)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Acelga | — | — | — |
| Aguacate | palta | — | — |
| Ají amarillo | ají escabeche, ají mirasol | — | — |
| Ajo | — | — | — |
| Ajo en polvo | ajo granulado | — | — |
| Alcachofa | alcaucil, alcachofas | — | — |
| Apio | apio España, celery | apio | — |
| Apionabo | raíz de apio, apio nabo, apio rábano | apio | — |
| Arracacha | racacha, virraca, apio criollo venezolano, zanahoria blanca, mandioquinha | — | — |
| Berenjena | — | — | — |
| Berza | berzas, col gallega, couve | — | — |
| Boniato | batata, camote, papa dulce, patata dulce | — | — |
| Brócoli | brécol | — | — |
| Brotes de bambú | bambú en conserva, retoños de bambú | — | — |
| Brotes de judía mungo | brotes de mungo, germinado de mungo, dientes de dragón, frijolito chino, raíces chinas | — | — |
| Brotes de soja amarilla | kongnamul, brotes de soja coreanos | soja | — |
| Calabacín | zapallito, calabacita, zucchini, zapallo italiano | — | — |
| Calabaza | zapallo, auyama, ahuyama, ayote, kabocha, calabaza japonesa | — | — |
| Castaña de agua | castañas de agua | — | — |
| Cebolla | — | — | — |
| Cebolla morada | cebolla roja | — | — |
| Cebolleta | cebolla de verdeo, cebolla tierna, cebolla larga, cebolla china, cebolla cambray, cebolla de cambray, calçot, calçots, negi | — | — |
| Cebollino | ciboulette | — | — |
| Cebollino chino | nira, cebollino de ajo, buchu | — | — |
| Chalota | echalote | — | — |
| Champiñón | champiñones, portobello | — | — |
| Chayote | chayota, güisquil, tayota, papa del aire, chuchu | — | — |
| Chile habanero | habanero, ají habanero, scotch bonnet, ají chombo | — | — |
| Chile poblano | pimiento poblano | — | — |
| Chirivía | chirivías, pastinaca | — | — |
| Chuño | tunta, moraya, chuño blanco, chuño negro | — | — |
| Col lombarda | repollo morado, lombarda | — | — |
| Col napa | repollo chino, hakusai, akusay | — | — |
| Coles de Bruselas | repollitos de Bruselas | — | — |
| Coliflor | — | — | — |
| Daikon | rábano japonés, nabo japonés, rábano blanco, nabo daikon | — | — |
| Endibia | endivia | — | — |
| Escarola | — | — | — |
| Espárrago blanco | espárragos blancos | — | — |
| Espárrago verde | espárragos trigueros | — | — |
| Espinaca | espinacas | — | — |
| Espinaca de agua | kangkong, ong choy, morning glory, rau muong | — | — |
| Grelos | grelo, nabizas | — | — |
| Guisante | guisantes, arvejas, chícharos, alverjas, petit pois | — | — |
| Haba tierna | habas, habitas, haba, haba fresca | — | — |
| Hinojo | — | — | — |
| Hoja de maíz | hojas de maíz, hoja para tamales, totomoxtle, chala, panca de choclo | — | sulfitos |
| Hoja de plátano | hojas de plátano, hoja de banano, hoja de bijao, hoja de achira | — | — |
| Jalapeño | jalapeños, chile jalapeño, chile serrano, chile cuaresmeño | — | — |
| Judía verde | judías verdes, chauchas, ejotes, vainitas, porotos verdes | — | — |
| Kale | col rizada | — | — |
| Lechuga | — | — | — |
| Maíz dulce | choclo, elote, jojoto, maíz tierno, maíz en lata | — | — |
| Malanga | yautía, ocumo, quequisque, tiquisque | — | — |
| Nabo | — | — | — |
| Nopal | nopales, nopalitos, penca de nopal | — | — |
| Okra | quimbombó, bamia, bhindi, ocra, molondrón | — | — |
| Olluco | ollucos, melloco, papa lisa, ulluco | — | — |
| Pak choi | bok choy, pak choy, bok choi, acelga china | — | — |
| Palmito | palmitos, corazón de palma, corazones de palmito | — | — |
| Papaya verde | lechosa verde | — | — |
| Patata | patatas, papa, papas | — | — |
| Pepino | — | — | — |
| Pimiento de Padrón | pimientos de Padrón, pimientos de Herbón | — | — |
| Pimiento rojo | morrón, ají morrón, pimentón rojo, chile morrón, locote | — | — |
| Pimiento verde | pimentón verde, locote verde, pimiento italiano, pimiento de freír | — | — |
| Puerro | poro, ajoporro, ajo porro | — | — |
| Puré de patata instantáneo | puré de patatas en copos, copos de patata, puré de papas instantáneo, escamas de puré | — | leche, sulfitos |
| Rábano | rabanito | — | — |
| Rábano picante | raiforte, raifort, rábano rusticano, horseradish, kren | — | sulfitos |
| Radicchio | achicoria roja, treviso | — | — |
| Raíz de loto | loto, renkon | — | sulfitos |
| Remolacha | betabel, betarraga, beterraga | — | — |
| Repollo | col | — | — |
| Rocoto | locoto, chile manzano | — | — |
| Rúcula | arúgula | — | — |
| Ruibarbo | — | — | — |
| Seta shiitake | shiitake, shiitake seco, hongo shiitake, shiitake deshidratado | — | — |
| Setas | hongos, callampas, seta de ostra, níscalo, níscalos, shimeji, maitake | — | — |
| Tirabeque | tirabeques, arveja china, chícharo chino, holantao, bisaltos | — | — |
| Tomate | jitomate | — | — |
| Tomate cherry | tomate cereza | — | — |
| Tomatillo | tomatillos, tomate verde mexicano, miltomate, tomate de cáscara | — | — |
| Yuca | mandioca, casava, guacamote | — | — |
| Zanahoria | zanahorias | — | — |

### Setas y algas (11)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Alga kombu | kombu, konbu, dashima, alga kelp | — | — |
| Alga nori | nori, láminas de nori, alga para sushi, gim sin sazonar, aonori | — | — |
| Alga wakame | wakame, miyeok | — | — |
| Boletus | porcini, funghi porcini, hongos porcini, boletus edulis, seta calabaza | — | — |
| Ensalada de alga wakame | ensalada de algas, ensalada wakame, goma wakame, chuka wakame | sésamo | gluten, soja |
| Huitlacoche | cuitlacoche | — | — |
| Nori sazonado | gim tostado, nori coreano, snack de nori, ajitsuke nori | — | gluten, crustáceos, pescado, soja, sésamo |
| Oreja de madera | oreja de Judas, hongo negro, seta negra china, mu er, kikurage | — | — |
| Seta de cardo | eryngii, seta de ostra rey | — | — |
| Seta enoki | enoki, enokitake, setas enoki | — | — |
| Trufa negra | trufa blanca, trufa fresca, trufa en conserva | — | — |

### Frutas (36)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Albaricoque | damasco, chabacano | — | — |
| Arándano | arándanos, blueberry, mora azul | — | — |
| Bérberos | zereshk, agracejo, bayas de agracejo, berberis | — | — |
| Cereza | cerezas | — | — |
| Ciruela | — | — | — |
| Ciruela pasa | ciruelas pasas, ciruela seca, ciruelas secas | — | sulfitos |
| Coco rallado | coco deshidratado | — | sulfitos |
| Compota de manzana | puré de manzana, salsa de manzana | — | sulfitos |
| Dátil | dátiles, dátil medjool | — | gluten |
| Frambuesa | frambuesas | — | — |
| Fresa | fresas, frutilla, frutillas | — | — |
| Granada | — | — | — |
| Higo | higos, breva, brevas | — | — |
| Higo chumbo | higos chumbos, fruto del nopal, higo de tuna | — | — |
| Higo seco | higos secos, higo paso, higos pasos | — | gluten, sulfitos |
| Kiwi | — | — | — |
| Lima | limón sutil, limón criollo, limón de pica | — | — |
| Limón | — | — | — |
| Mandarina | clementina, tangerina | — | — |
| Mango | — | — | — |
| Manzana | — | — | — |
| Maracuyá | parchita, chinola, parcha, fruta de la pasión | — | — |
| Melocotón | durazno | — | — |
| Melón | — | — | — |
| Naranja | — | — | — |
| Orejones | albaricoque seco, orejones de albaricoque, damasco seco, orejones de melocotón | — | sulfitos |
| Pera | pera nashi, pera asiática, pera coreana | — | — |
| Piña | ananá, ananás | — | — |
| Plátano | banana, banano, guineo, cambur | — | — |
| Plátano macho | plátano verde, plátano maduro, plátano hartón, plátano para freír | — | — |
| Pomelo | toronja | — | — |
| Sandía | patilla | — | — |
| Uva | uvas | — | — |
| Uvas pasas | pasas, uva pasa, pasas de uva, pasas sultanas, pasas de Corinto | — | sulfitos |
| Yaca | jackfruit, jaca, yaca verde, nangka | — | sulfitos |
| Yuzu | zumo de yuzu, jugo de yuzu | — | — |

### Legumbres y soja (42)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Altramuz | altramuces, lupines, tarwi, chocho, tauri, chochos | altramuces | — |
| Alubia blanca | alubias, judías blancas, porotos, frijoles blancos, habichuelas blancas | — | — |
| Alubia carilla | judía carilla, frijol carita, frijol de castilla, caupí, frijol caupí, frijol de carita, judía de careta, lobia | — | — |
| Alubia cocida | alubias cocidas, judías cocidas, porotos en lata, frijoles cocidos | — | sulfitos |
| Alubia roja | judías rojas, porotos colorados, frijol rojo, frijoles rojos, habichuelas rojas, alubia pinta, judía pinta | — | — |
| Aquafaba | agua de garbanzos, líquido de garbanzos, agua de cocción de garbanzos | — | sulfitos |
| Carne picada vegetal | carne picada vegana, carne molida vegetal, carne molida vegana, picada vegetal | — | gluten, huevo, soja, apio, mostaza |
| Chana dal | garbanzo partido, garbanzos partidos, garbanzo indio partido | — | — |
| Edamame | vainas de soja | soja | — |
| Faba asturiana | fabes, judión, judiones, verdinas | — | — |
| Falafel | masa de falafel, preparado para falafel, mezcla para falafel | — | gluten, soja, sésamo, sulfitos |
| Fiambre vegetal | fiambre vegano, embutido vegano, embutido vegetal, lonchas vegetales | — | gluten, huevo, soja, leche, apio, mostaza |
| Frijol negro | frijoles negros, judías negras secas, caraotas negras, porotos negros, feijão preto, poroto negro | — | — |
| Frijol pinto | frijoles pintos, poroto pinto | — | — |
| Frijoles refritos | frijoles volteados, frijoles molidos, refried beans | — | soja |
| Gandul | gandules, guandú, guandul, quinchoncho, frijol de palo, arhar dal, toor dal | — | — |
| Garbanzo | garbanzos, garbanzo seco | — | — |
| Garbanzo cocido | garbanzos cocidos, garbanzos de bote, garbanzos en lata | — | sulfitos |
| Garrofón | pallar, pallares, judía de Lima, frijol de Lima, garrofó | — | — |
| Haba seca | habas secas, favas, habas secas peladas, ful medames, ful | — | — |
| Hamburguesa vegetal | hamburguesa vegana, hamburguesa vegetariana, medallón vegetal, burger vegetal | — | gluten, huevo, soja, leche, frutos de cáscara, apio, mostaza, sésamo |
| Harina de soja tostada | kinako, konggaru | soja | — |
| Judía azuki | azuki, adzuki, judías azuki, frijol azuki | — | — |
| Judía mungo | frijol mungo, poroto mung, mungo, judías mungo, moong dal, mung | — | — |
| Lenteja | lentejas, lenteja pardina, lenteja castellana | — | — |
| Lenteja cocida | lentejas cocidas, lentejas de bote, lentejas en lata | — | sulfitos |
| Lenteja roja | lentejas rojas, masoor dal, lenteja coral, lenteja naranja | — | — |
| Natto | soja fermentada natto | soja | gluten, pescado, mostaza |
| Piel de tofu | yuba, foo chuk, fu zhu, palitos de tofu secos | soja | sulfitos |
| Proteína de guisante texturizada | guisante texturizado, proteína texturizada de guisante | — | — |
| Proteína vegetal en tiras | tiras veganas, bocados veganos, pollo vegetal, pollo vegano | — | gluten, huevo, soja, apio, mostaza, sésamo |
| Salchicha vegetal | salchicha vegana, salchicha vegetariana, salchichas veganas | — | gluten, huevo, soja, leche, apio, mostaza |
| Soja en grano | soja amarilla, habas de soja, soya en grano, frijol de soya, poroto de soja | soja | — |
| Soja negra fermentada | judías negras fermentadas, frijoles negros fermentados, douchi, habas negras fermentadas | soja | gluten |
| Soja texturizada | proteína de soja, soya texturizada, proteína de soya, carne de soya, soja texturizada fina, carne de soja | soja | — |
| Tempeh | — | soja | gluten, sésamo |
| Tofu | tofu sedoso, tofu firme, tofu blando, tofu ahumado | soja | gluten, sésamo |
| Tofu fermentado | furu, sufu, tofu rojo fermentado, fu ru | soja | gluten, sésamo |
| Tofu frito | tofu puffs, tau pok, aburaage, yubu, atsuage | soja | gluten |
| Tofu para inari | inari, inariage, bolsitas de tofu frito, inarizushi no moto | gluten, soja | pescado |
| Tofu prensado con especias | tofu seco chino, dougan, doufu gan, tofu de cinco especias | soja | gluten, cacahuetes, sésamo |
| Urad dal | urad, lenteja negra india, judía urd, mungo negro | — | — |

### Cereales, harinas y pan (123)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Almidón de trigo | fécula de trigo, tang mien, wheat starch | gluten | — |
| Almidón de yuca | almidón de mandioca, fécula de mandioca, polvilho, almidón agrio, harina de tapioca | — | sulfitos |
| Arroz | arroz blanco, arroz jazmín, arroz largo, arroz arborio, arroz carnaroli, arroz para risotto, arroz bomba, arroz redondo, arroz de grano largo, arroz basmati, arroz para sushi, arroz japonés | — | — |
| Arroz glutinoso | arroz pegajoso, sticky rice, arroz para mochi, malagkit, mochigome, chapssal | — | — |
| Arroz inflado | arroz hinchado, cereales de arroz inflado, arroz insuflado | — | gluten |
| Arroz integral | — | — | — |
| Avena | copos de avena, hojuelas de avena, avena en hojuelas | gluten | — |
| Avena sin gluten | copos de avena sin gluten, avena certificada sin gluten, avena sin TACC | gluten | — |
| Broa | broa de maíz, pan de maíz gallego | gluten | — |
| Bulgur | trigo bulgur, burgul, burgol, trigo burgol, bulgur fino | gluten | — |
| Cebada | cebada perlada | gluten | — |
| Chapati | pan chapati, phulka, chapatis | gluten | leche |
| Copos de maíz | hojuelas de maíz, cereal de maíz | — | gluten |
| Cuscús | cous cous, couscous, cuscús integral, cuscús de cebada, alcuzcuz | gluten | — |
| Cuscús perlado | cuscús israelí, ptitim, perlas de cuscús, maftoul, moghrabieh | gluten | — |
| Cuscús sin gluten | cuscús de maíz, cuscús de maíz y arroz | — | — |
| Espelta | farro, escanda, trigo espelta | gluten | — |
| Fécula de patata | almidón de patata, almidón de papa, fécula de papa | — | sulfitos |
| Fideos chinos al huevo | noodles al huevo, egg noodles | gluten, huevo | soja |
| Fideos chinos de trigo | fideos de trigo chinos, lamian, noodles de trigo, pancit canton, fideos chow mein | gluten | huevo |
| Fideos de arroz | fideos chinos de arroz, noodles de arroz, vermicelli de arroz, fideos para pad thai | — | — |
| Fideos de arroz frescos | ho fun, hor fun, kway teow, shahe fen | — | gluten |
| Fideos de boniato | dangmyeon, fideos para japchae, fideos coreanos de batata, fideos de camote | — | crustáceos |
| Fideos de celofán | fideos transparentes, glass noodles, fideos de judía mungo, vermicelli de mungo | — | — |
| Fideos instantáneos | ramen instantáneo, ramyeon, ramyun, noodles instantáneos | gluten | crustáceos, huevo, pescado, soja, leche, apio, sésamo, moluscos |
| Fideos ramen | noodles de ramen, fideos chukamen, fideos para yakisoba | gluten | huevo |
| Fideos shirataki | shirataki, fideos de konjac, konnyaku, ito konnyaku, konjac | — | gluten, soja |
| Fideos soba | soba, fideos de trigo sarraceno, fideos de alforfón | gluten | — |
| Fideos soba sin trigo | juwari soba, soba 100 % trigo sarraceno, soba sin gluten | — | — |
| Fideos somen | somen, somyeon, fideos finos japoneses | gluten | sésamo |
| Fideos udon | udon, noodles udon | gluten | pescado, soja |
| Freekeh | farik, trigo verde, trigo verde ahumado, freekah, frikeh | gluten | — |
| Galletas saladas | galletas de soda, galletas de agua, galletas saltinas, crackers | gluten | soja, leche, sésamo, sulfitos |
| Gluten vital de trigo | gluten vital, harina de gluten, gluten en polvo | gluten | — |
| Gnocchi | ñoquis, gnocchis, ñoqui, gnocchi de patata | gluten | huevo, leche, sulfitos |
| Harina atta | atta, harina para chapati, harina para roti, chapati atta | gluten | — |
| Harina de almendra | almendra molida, almendra en polvo | frutos de cáscara | — |
| Harina de altramuz | harina de lupino, harina de tarwi | altramuces | — |
| Harina de arroz | — | — | — |
| Harina de arroz glutinoso | harina de arroz pegajoso, harina de arroz dulce, harina para mochi, mochiko, shiratamako, chapssalgaru | — | — |
| Harina de avena | avena molida, avena en polvo | gluten | — |
| Harina de centeno | — | gluten | — |
| Harina de coco | — | — | sulfitos |
| Harina de espelta | harina de espelta integral, harina de escanda | gluten | — |
| Harina de fuerza | harina panificable, harina panadera, harina 000, harina de gran fuerza, harina manitoba | gluten | soja |
| Harina de fufu | fufu, foufou, preparado para fufu | — | sulfitos |
| Harina de garbanzo | besan, harina besan, gram flour | — | — |
| Harina de maíz | grits | — | — |
| Harina de maíz precocida | harina para arepas, masarepa, harina de maíz blanco precocida | — | — |
| Harina de soja | harina de soya | soja | — |
| Harina de trigo | harina, harina común, harina preparada, harina 0000, harina 00, maida, harina blanca, harina floja | gluten | — |
| Harina de trigo sarraceno | harina de alforfón, harina de sarraceno | — | — |
| Harina de yuca | fariña, farinha de mandioca, harina de mandioca | — | — |
| Harina integral | harina de trigo integral | gluten | — |
| Harina leudante | harina bizcochona, harina con levadura, harina con polvos de hornear | gluten | — |
| Harina para freír | harina de fritura, harina para rebozar, harina especial para fritos | gluten | huevo, leche |
| Harina para okonomiyaki | okonomiyaki ko, harina para takoyaki | gluten | crustáceos, pescado, soja, moluscos |
| Harina para tempura | mezcla para tempura, tempurako, harina coreana para freír, twigim garu | gluten | huevo, soja, leche |
| Harina para tortitas coreanas | buchimgaru, harina para pajeon, mezcla para jeon | gluten | crustáceos, soja, moluscos |
| Harina sin gluten | mezcla de harinas sin gluten, preparado sin gluten, premezcla sin TACC, harina sin TACC | — | gluten, huevo, soja, leche, altramuces |
| Hojas de brick | masa brick, pasta brick, hojas de brik, warqa, hojas de pastela | gluten | soja |
| Injera | enjera, pan etíope, injera de teff | — | gluten |
| Maicena | almidón de maíz, fécula de maíz, maizena, harina fina de maíz | — | — |
| Maíz pozolero | maíz cacahuacintle, hominy, mote de maíz, maíz pelado | — | sulfitos |
| Masa de hojaldre | hojaldre, pasta de hojaldre, masa de milhojas, lámina de hojaldre, masa hojaldrada | gluten | soja, leche |
| Masa de hojaldre sin gluten | hojaldre sin gluten, hojaldre sin TACC | — | gluten, huevo, soja, leche, altramuces |
| Masa de pizza | base de pizza | gluten | soja, leche |
| Masa de rollitos de primavera | obleas de rollitos de primavera, láminas para rollitos de primavera, obleas de lumpia, masa de arrolladitos primavera | gluten | huevo, soja, leche |
| Masa filo | pasta filo, masa phyllo, masa philo, hojas de filo, phyllo, yufka | gluten | soja, leche |
| Masa harina | harina de maíz nixtamalizada, masa de maíz nixtamalizada, harina para tortillas de maíz, harina para tamales | — | — |
| Masa kataifi | kataifi, kadaif, fideos kataifi, masa para kunafa | gluten | — |
| Masa madre | masa madre de trigo, masa madre de centeno, fermento natural, levain | gluten | — |
| Masa quebrada | masa brisa, masa brisée, pasta brisa | gluten | huevo, soja, leche |
| Masa quebrada dulce | masa sablée, pasta frola, masa frola | gluten | huevo, soja, leche, frutos de cáscara |
| Masa wonton | masa wantán, obleas de wonton, láminas de wonton, pasta wonton | gluten | huevo |
| Mijo | mijo perla, bajra, harina de mijo, mijo pelado | — | — |
| Obleas de empanadilla | tapas de empanada, tapas para empanadas, discos para empanadas, masa para empanadillas, discos de empanada | gluten | soja, leche |
| Obleas de empanadilla sin gluten | tapas de empanada sin gluten, tapas de empanada sin TACC, masa de empanadilla sin gluten | — | gluten, huevo, soja, leche |
| Obleas para gyoza | masa para gyoza, obleas de gyoza, masa para mandu, mandupi | gluten | huevo, soja |
| Orzo | risoni, kritharaki, pasta orzo, puntalette | gluten | huevo |
| Pan | pan blanco, pan francés, bolillo, marraqueta, telera, baguette, chapata, barra de pan, focaccia, hogaza, pan de pueblo | gluten | soja, leche |
| Pan bao | bao, gua bao, mantou, pan chino al vapor, bollo al vapor | gluten | leche |
| Pan brioche | brioche, pan de brioche | gluten, huevo | soja, leche |
| Pan de centeno | pan negro, pan alemán, pumpernickel | gluten | soja, sésamo |
| Pan de hamburguesa | pan para hamburguesa, bollo de hamburguesa, pan de hot dog, pan de perrito | gluten | huevo, soja, leche, sésamo |
| Pan de molde | pan lactal, pan de caja, pan tajado, pan de sándwich | gluten | soja, leche, sésamo |
| Pan de pita | pita, pan pita, pan árabe, pan sirio | gluten | soja, leche, sésamo |
| Pan de semillas | pan multicereales, pan de cereales y semillas, pan con semillas | gluten | soja, leche, frutos de cáscara, sésamo, altramuces |
| Pan lavash | lavash, pan armenio, pan de dürüm | gluten | leche, sésamo |
| Pan naan | naan, pan indio, naan de ajo | gluten | huevo, soja, leche, sésamo |
| Pan rallado | pan molido, apanadura | gluten | soja, leche, sésamo |
| Pan rallado sin gluten | panko sin gluten, pan rallado sin TACC | — | gluten, huevo, soja, leche, altramuces |
| Pan sin gluten | pan sin TACC, pan de molde sin gluten | — | gluten, huevo, soja, leche, altramuces |
| Panko | — | gluten | soja, leche |
| Papadum | pappadam, papad, poppadom, papadums | — | gluten, sulfitos |
| Papel de arroz | obleas de arroz, oblea vietnamita, hojas de arroz, banh trang, rice paper | — | — |
| Paratha | pan paratha, parathas | gluten | soja, leche |
| Pasta al huevo | tallarines al huevo, nidos al huevo, pappardelle, pasta seca al huevo | gluten, huevo | — |
| Pasta de tinta de calamar | pasta negra, espaguetis negros, pasta con tinta de sepia, pasta al nero di seppia | gluten, moluscos | huevo, pescado |
| Pasta fresca | tallarines frescos, tagliatelle frescos, espaguetis frescos, fettuccine frescos | gluten | huevo |
| Pasta seca | pasta, espaguetis, macarrones, pasta integral, penne, fusilli, linguine | gluten | — |
| Pasta sin gluten | espaguetis sin gluten, macarrones sin gluten, fideos sin TACC | — | huevo, soja, altramuces |
| Perlas de tapioca | tapioca, boba, sagú | — | gluten, sulfitos |
| Picatostes | crutones, croutons, cubos de pan tostado, pan frito | gluten | soja, leche, sésamo |
| Picos de pan | picos, colines, regañás, rosquilletas | gluten | soja, leche, sésamo |
| Placas de lasaña | láminas de lasaña, placas de canelones, tubos de canelones, pasta para lasaña | gluten | huevo |
| Polenta | sémola de maíz, polenta instantánea | — | — |
| Preparado para tortitas | mezcla para pancakes, harina para hot cakes, mezcla para panqueques, harina para tortitas | gluten | huevo, soja, leche |
| Quinoa | quinua | — | — |
| Ravioli | raviolis, ravioles, pasta rellena, agnolotti | gluten | crustáceos, huevo, pescado, soja, leche, frutos de cáscara, apio, moluscos |
| Seitán | carne de trigo | gluten | soja |
| Sémola de trigo | sémola, semolina, sémola de trigo duro, semola rimacinata, suji, sooji, sémola fina | gluten | — |
| Sorgo | harina de sorgo, jowar, sorgo en grano | — | — |
| Spätzle | spaetzle, nockerl | gluten, huevo | leche |
| Teff | harina de teff, grano de teff, tef | — | — |
| Tortellini | tortellinis, tortelloni, cappelletti, capeletis | gluten | huevo, soja, leche, frutos de cáscara, apio |
| Tortilla de maíz | tortillas de maíz | — | gluten |
| Tortilla de trigo | tortillas de trigo, tortilla de harina, tortillas de harina | gluten | soja, leche, sulfitos |
| Totopos | totopo, nachos, tortilla chips, tostadas de maíz | — | gluten, soja, leche |
| Trigo en grano | trigo tierno, trigo blando, trigo pelado, trigo perlado, granos de trigo, mote de trigo, trigo mote | gluten | — |
| Trigo khorasan | kamut, harina de kamut, harina de trigo khorasan | gluten | — |
| Trigo sarraceno | alforfón, trigo negro | — | — |
| Tteok | pastel de arroz coreano, pastelitos de arroz coreanos, garaetteok, tteok para tteokbokki | — | gluten, soja |

### Carne, aves y embutidos (69)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Alheira | alheiras, alheira de Mirandela | gluten | soja, leche |
| Beicon | bacón, panceta ahumada, tocino ahumado, lardons, tiras de beicon | — | soja, leche, apio |
| Bratwurst | salchicha bratwurst, weisswurst, salchicha de Núremberg | — | gluten, huevo, soja, leche, apio, mostaza |
| Butifarra blanca | butifarra cocida, botifarra blanca | — | huevo, soja, leche |
| Butifarra fresca | butifarra cruda | — | soja, leche, sulfitos |
| Butifarra negra | botifarra negra | — | gluten, soja, leche |
| Carne de cerdo | cerdo, puerco, chancho, magro de cerdo | — | — |
| Carne de kebab | carne de döner, carne de shawarma, carne para kebab, kebab loncheado | — | gluten, soja, leche, apio, mostaza |
| Carne picada | carne molida, carne picada de ternera, carne picada mixta | — | gluten, soja, sulfitos |
| Cecina de León | cecina de vaca, cecina de vacuno | — | — |
| Charqui | charque, tasajo, ch'arki | — | — |
| Chistorra | txistorra | — | soja, leche |
| Chorizo criollo | chorizo argentino, chorizo parrillero | — | gluten, soja, leche, sulfitos |
| Chorizo curado | chorizo ibérico | — | soja, leche, apio |
| Chorizo mexicano | chorizo de Toluca, longaniza mexicana | — | cacahuetes, soja, frutos de cáscara |
| Chouriço | chorizo portugués, chouriço de carne | — | soja, leche, sulfitos |
| Conejo | — | — | — |
| Confit de pato | pato confitado, muslo de pato confitado | — | — |
| Cordero | borrego, lechazo, cordero lechal | — | — |
| Corteza de cerdo | cortezas de cerdo, chicharrón de cerdo, cuero de cerdo | — | gluten, soja, leche |
| Costillas de cerdo | — | — | — |
| Farinato | farinato de Ciudad Rodrigo | gluten | — |
| Farinheira | farinheiras | gluten | soja, leche, sulfitos |
| Fiambre de pavo | fiambre de pechuga de pavo, pechuga de pavo en lonchas, pechuga de pavo cocida, jamón de pavo | — | soja, leche, apio |
| Foie gras de pato | hígado graso de pato, foie micuit | — | huevo, leche, sulfitos |
| Fuet | espetec, secallona | — | soja, leche |
| Guanciale | papada de cerdo curada, carrillada curada italiana | — | — |
| Hueso de jamón | — | — | — |
| Jamón cocido | jamón york, jamón inglés, jamón de pierna, jamón dulce, fiambre de jamón | — | soja, leche, apio |
| Jamón de Parma | prosciutto, prosciutto di Parma, prosciutto crudo, jamón de San Daniele | — | — |
| Jamón serrano | jamón curado, jamón crudo, jamón ibérico, paleta ibérica | — | — |
| Lacón | lacón cocido, lacón gallego, lacón curado | — | soja, leche, apio |
| Lomo adobado | cinta de lomo adobada, lomo de cerdo adobado | — | soja, leche, sulfitos |
| Lomo de cerdo | cinta de lomo, filetes de lomo | — | — |
| Lomo embuchado | caña de lomo, lomo curado, lomo ibérico | — | soja, leche |
| Longaniza fresca | longanizas frescas, longaniza blanca, longaniza roja | — | soja, leche, sulfitos |
| Manteca de cerdo | grasa de cerdo, manteca de puerco, manteca de chancho | — | — |
| Merguez | salchicha merguez, merguez de cordero, salchichas merguez | — | gluten, soja, leche, mostaza, sulfitos |
| Morcilla | moronga, prietas, morcilla de cebolla, prieta, morcilla de arroz | — | gluten, soja, leche, frutos de cáscara |
| Morcilla de Burgos | — | — | — |
| Morcilla dulce | morcilla canaria | — | gluten, cacahuetes, frutos de cáscara |
| Mortadela | mortadella, mortadela de Bolonia, mortadela italiana | — | gluten, soja, leche, frutos de cáscara, apio |
| Mortadela vietnamita | cha lua, gio lua, jamón vietnamita | pescado | gluten, huevo, soja, leche |
| Muslo de pollo | muslos de pollo, contramuslo, jamoncito de pollo, pierna de pollo | — | — |
| Nduja | nduja calabresa | — | — |
| Panceta fresca | panceta de cerdo | — | — |
| Pancetta | panceta italiana, pancetta arrotolata, pancetta dulce | — | soja, leche, apio |
| Pastrami | pastrón | — | soja, leche, apio, mostaza |
| Paté de hígado | paté de cerdo, paté de campaña, leberwurst, pasta de hígado | — | gluten, huevo, soja, leche, frutos de cáscara, apio, mostaza |
| Pato | — | — | — |
| Pavo | guajolote, chompipe, filete de pavo, pechuga de pavo fresca | — | — |
| Pechuga de pollo | pechugas de pollo | — | — |
| Pepperoni | salami picante para pizza | — | soja, leche, apio, mostaza |
| Pollo | pollo entero | — | — |
| Preparado de carne picada | burger meat, hamburguesa de ternera, carne para hamburguesas | — | gluten, soja, sulfitos |
| Salami | salame, salamín, salami Milano | — | soja, leche, apio, mostaza |
| Salchicha | salchichas, salchicha fresca, salchicha de cerdo, salchichas frescas | — | gluten, soja, leche, apio, mostaza, sulfitos |
| Salchicha china | lap cheong, lap chong, lap xuong, chorizo chino | gluten, soja | leche, sésamo |
| Salchicha de Frankfurt | frankfurt, salchicha de Viena, salchicha vienesa, vienesa, wiener | — | gluten, soja, leche, apio, mostaza |
| Salchicha inglesa | salchicha británica, bangers, salchicha de Cumberland | gluten | soja, sulfitos |
| Salchicha italiana | salsiccia, salchicha fresca italiana | — | soja, leche, sulfitos |
| Salchicha polaca | kielbasa, salchicha ahumada polaca | — | gluten, soja, leche, apio, mostaza |
| Salchichón | salchichón ibérico, salchichón de Vic | — | soja, leche, apio |
| Sobrasada | sobrasada de Mallorca, sobrassada | — | soja, leche |
| Solomillo de cerdo | — | — | — |
| Speck | jamón ahumado tirolés, speck del Tirol | — | — |
| Sucuk | sujuk, soujouk, chorizo turco, salchichón turco | — | soja, leche, apio, mostaza |
| Ternera | carne de ternera, carne de res, carne de vacuno, carne de vaca, vacuno | — | — |
| Tocino blanco | tocino salado, tocino ibérico | — | — |

### Pescado y marisco (58)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Almeja | almejas, chirla, chirlas | moluscos | — |
| Anchoa | anchoas, anchoas en aceite, anchoas en salazón | pescado | — |
| Anchoas secas | ikan bilis, anchoítas secas, boquerones secos, dilis, anchoas secas coreanas, myeolchi, sardinillas secas, niboshi | pescado | crustáceos, moluscos |
| Anguila kabayaki | unagi, anguila asada japonesa, unagi kabayaki | gluten, pescado, soja | — |
| Arenque | arenques, arenque ahumado, kipper | pescado | — |
| Arenque en escabeche | arenque marinado, arenque encurtido, arenque en vinagre, rollmops | pescado | mostaza, sulfitos |
| Atún en conserva | atún en lata, atún en aceite, bonito en conserva, ventresca en conserva | pescado | soja |
| Atún fresco | lomo de atún, filete de atún | pescado | — |
| Bacalao | bacalao fresco, skrei | pescado | — |
| Bacalao en salazón | bacalao salado, bacalao seco, bacalao desalado, bacalhau | pescado | sulfitos |
| Berberecho | berberechos, berberechos en conserva, berberechos al natural | moluscos | — |
| Bogavante | lubrigante | crustáceos | sulfitos |
| Bolas de pescado | fish balls, bolitas de pescado | pescado | gluten, crustáceos, huevo, soja, moluscos |
| Bonito del norte | bonito fresco | pescado | — |
| Boquerón | boquerones, anchoveta, bocarte, bocartes | pescado | — |
| Boquerones en vinagre | anchoas en vinagre | pescado | sulfitos |
| Caballa | macarela, verdel | pescado | — |
| Caballa en conserva | caballa en aceite, melva en conserva | pescado | — |
| Calamar | calamares, chipirón, chipirones, pota | moluscos | — |
| Cangrejo | jaiba, jaibas, nécora, centollo, buey de mar | crustáceos | sulfitos |
| Caracoles | caracol, caracol de tierra | moluscos | — |
| Caviar | huevas de esturión | pescado | — |
| Cigala | cigalas, langostino de Noruega | crustáceos | sulfitos |
| Dorada | — | pescado | — |
| Gamba | gambas, camarón, camarones | crustáceos | sulfitos |
| Gambas fermentadas coreanas | saeujeot, camarones salados coreanos, gambitas saladas fermentadas | crustáceos | — |
| Gambas secas | camarón seco, camarones secos, gamba seca | crustáceos | sulfitos |
| Gulas | gula, sucedáneo de angulas | pescado | gluten, crustáceos, huevo, soja, leche, moluscos |
| Huevas de salmón | ikura, caviar de salmón | pescado | gluten, soja |
| Kamaboko | narutomaki, chikuwa, pastel de pescado japonés | pescado | gluten, crustáceos, huevo, soja, moluscos |
| Katsuobushi | copos de bonito, copos de bonito seco, bonito seco | pescado | — |
| Langostino | langostinos | crustáceos | sulfitos |
| Lenguado | lenguados | pescado | — |
| Lubina | róbalo | pescado | — |
| Mejillón | mejillones, choros, choritos, cholgas | moluscos | — |
| Mejillones en escabeche | mejillones en conserva, mejillones en lata | moluscos | — |
| Mentaiko | tarako, huevas de abadejo picantes, myeongnanjeot | pescado | gluten, soja, sésamo |
| Merluza | pescadilla, kokotxas, cocochas | pescado | — |
| Mojama | mojama de atún | pescado | — |
| Palitos de cangrejo | surimi, kanikama, palitos de surimi | pescado | gluten, crustáceos, huevo, soja, leche, moluscos |
| Pan de gambas | krupuk, kroepoek, chips de gambas, galletas de camarón, cortezas de gambas | crustáceos | gluten, huevo, pescado, soja, sésamo |
| Pargo | pargo rojo, huachinango, guachinango, chillo | pescado | — |
| Pastel de pescado coreano | eomuk, odeng, fish cake coreano | pescado | gluten, crustáceos, huevo, soja, moluscos |
| Percebe | percebes | crustáceos | — |
| Pez espada | emperador, filete de pez espada | pescado | — |
| Pulpo | — | moluscos | — |
| Rape | — | pescado | — |
| Salmón | — | pescado | — |
| Salmón ahumado | — | pescado | — |
| Sardina | sardinas | pescado | — |
| Sardinas en conserva | sardinas en lata, sardinillas, sardinas en aceite | pescado | — |
| Sepia | choco | moluscos | — |
| Sucedáneo de caviar | huevas de lumpo, huevas de mújol, caviar de lumpo | pescado | moluscos |
| Tinta de calamar | tinta de sepia, tinta de chipirón | moluscos | — |
| Tobiko | huevas de pez volador, masago, huevas de capelán | pescado | gluten, soja |
| Trucha | — | pescado | — |
| Trucha ahumada | filetes de trucha ahumada | pescado | — |
| Vieira | vieiras, concha de abanico, conchas de abanico, zamburiña, zamburiñas | moluscos | — |

### Huevos, lácteos y bebidas vegetales (88)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Ayran | doogh, yogur bebible salado, lassi salado | leche | — |
| Bebida de almendra | leche de almendras | frutos de cáscara | — |
| Bebida de arroz | leche de arroz | — | — |
| Bebida de avellana | leche de avellanas, bebida vegetal de avellana | frutos de cáscara | gluten, soja |
| Bebida de avena | leche de avena | gluten | — |
| Bebida de coco | bebida vegetal de coco | — | soja, frutos de cáscara |
| Bebida de espelta | leche de espelta, bebida vegetal de espelta | gluten | — |
| Bebida de soja | leche de soja, leche de soya, bebida de soya | soja | — |
| Burrata | burrata de búfala | leche | — |
| Clara de huevo | claras, clara pasteurizada, clara líquida | huevo | — |
| Clara de huevo en polvo | albúmina de huevo, albúmina en polvo, ovoalbúmina, merengue en polvo | huevo | — |
| Crema agria | nata agria, crema ácida, sour cream, crema mexicana, smetana | leche | — |
| Crème fraîche | crema fresca francesa, nata fresca francesa | leche | — |
| Ghee | mantequilla clarificada, samna, smen | leche | — |
| Grana padano | queso grana padano, queso grana | leche | huevo |
| Huevo | huevos, blanquillos, huevo de codorniz, huevos de codorniz, huevo pasteurizado, huevo líquido | huevo | — |
| Huevo centenario | huevo de mil años, huevo milenario, pidan | huevo | — |
| Huevo salado | huevo de pato salado, huevos salados, yema de huevo salada | huevo | — |
| Kéfir | kéfir de leche | leche | — |
| Labneh | labne, queso de yogur, yogur colado libanés | leche | — |
| Leche | leche entera, leche de vaca, leche semidesnatada, leche desnatada | leche | — |
| Leche condensada | — | leche | — |
| Leche de coco | leche de coco en lata | — | sulfitos |
| Leche de coco en polvo | crema de coco en polvo, leche de coco deshidratada | — | leche |
| Leche en polvo | leche en polvo entera, leche en polvo desnatada, leche deshidratada | leche | soja |
| Leche evaporada | — | leche | soja |
| Leche sin lactosa | leche deslactosada | leche | — |
| Mantequilla | — | leche | — |
| Mantequilla sin lactosa | mantequilla deslactosada | leche | — |
| Mantequilla vegana | margarina vegana, margarina sin leche | — | soja, frutos de cáscara |
| Margarina | margarina vegetal | — | soja, leche |
| Mascarpone | — | leche | — |
| Mozzarella | muzzarella, queso mozzarella, muzarela, mozzarella de búfala, fior di latte | leche | — |
| Nata | crema de leche, nata para cocinar, media crema, crema para batir, nata para montar, nata líquida | leche | soja |
| Nata de avena | crema de avena para cocinar, nata vegetal de avena, nata de avena para cocinar | gluten | — |
| Nata de soja | crema de soja, crema de soja para cocinar, nata vegetal de soja | soja | — |
| Nata sin lactosa | crema de leche sin lactosa, crema de leche deslactosada | leche | — |
| Nata vegana para cocinar | nata vegana para montar, nata de coco | — | gluten, soja, frutos de cáscara |
| Nata vegetal | crema vegetal para cocinar | — | gluten, soja, leche, frutos de cáscara |
| Nata vegetal para montar | crema vegetal para montar, crema vegetal para batir, nata vegetal montada, crema chantilly vegetal | — | soja, leche |
| Paneer | queso paneer, queso indio, panir | leche | — |
| Parmesano vegano | queso rallado vegano | — | soja, frutos de cáscara, sésamo |
| Queso azul | roquefort, gorgonzola, stilton, queso roquefort, queso gorgonzola, cabrales, queso de Valdeón | leche | — |
| Queso brie | brie, camembert, queso camembert | leche | — |
| Queso cheddar | cheddar | leche | — |
| Queso cotija | cotija, queso añejo mexicano | leche | — |
| Queso cottage | cottage, cottage cheese | leche | — |
| Queso crema | queso de untar, queso para untar | leche | — |
| Queso crema vegano | queso de untar vegano | — | gluten, soja, frutos de cáscara |
| Queso curado | queso semicurado, queso mahón, queso viejo | leche | huevo |
| Queso de cabra | rulo de cabra | leche | huevo |
| Queso de tetilla | queso tetilla, queso San Simón | leche | — |
| Queso edam | edam, queso de bola | leche | — |
| Queso emmental | emmental, queso suizo | leche | — |
| Queso feta | feta | leche | — |
| Queso fontina | fontina, queso fontal | leche | — |
| Queso fresco | queso blanco, queso ranchero, queso de Burgos | leche | — |
| Queso fundido en lonchas | queso americano, queso para hamburguesa, queso procesado | leche | soja |
| Queso gouda | gouda, queso holandés | leche | huevo |
| Queso gruyère | gruyère, gruyer, queso gruyer, comté | leche | — |
| Queso halloumi | halloumi, hellim, queso chipriota | leche | — |
| Queso havarti | havarti | leche | — |
| Queso Idiazábal | idiazábal | leche | huevo |
| Queso Oaxaca | queso de hebra, quesillo de Oaxaca | leche | — |
| Queso panela | — | leche | — |
| Queso parmesano | parmesano, parmigiano reggiano, parmigiano, queso rallado parmesano | leche | huevo |
| Queso pecorino | pecorino, pecorino romano, pecorino sardo | leche | huevo |
| Queso provolone | provolone, provoleta | leche | huevo |
| Queso quark | quark, queso fresco batido, tvorog, fromage blanc | leche | — |
| Queso raclette | raclette | leche | huevo |
| Queso rallado | queso rallado para fundir, queso para gratinar, queso rallado cuatro quesos | leche | huevo |
| Queso sin lactosa | queso deslactosado, queso fresco sin lactosa, queso crema sin lactosa | leche | huevo |
| Queso vegano | queso sin leche | — | gluten, soja, frutos de cáscara |
| Queso vegano de anacardo | queso de anacardos, queso vegetal de anacardo | frutos de cáscara | soja |
| Queso vegano de coco | queso vegano de aceite de coco | — | gluten, soja |
| Requesón | ricotta, mató | leche | — |
| Skyr | yogur islandés | leche | — |
| Suero de mantequilla | buttermilk, mazada | leche | — |
| Sustituto vegetal de huevo | huevo vegano | — | gluten, huevo, soja, altramuces |
| Torta del Casar | queso de la Serena, torta de la Serena, queso Serra da Estrela, queijo da Serra | leche | — |
| Yema de huevo | yemas | huevo | — |
| Yogur de almendra | yogur vegano de almendra, yogur vegetal de almendra | frutos de cáscara | soja |
| Yogur de avena | yogur vegano de avena, yogur vegetal de avena | gluten | soja |
| Yogur de coco | yogur vegano de coco, yogur vegetal de coco | — | soja |
| Yogur de soja | yogur de soya, yogurt de soya | soja | — |
| Yogur griego | yogurt griego | leche | — |
| Yogur natural | yogur, yogurt, yogurt natural, dahi | leche | — |
| Yogur sin lactosa | yogur deslactosado | leche | — |

### Frutos secos y semillas (20)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Almendra | almendras, almendra marcona, almendra laminada, almendra fileteada, granillo de almendra | frutos de cáscara | — |
| Anacardo | anacardos, castañas de cajú, marañón, merey, castaña de cajú, cajú | frutos de cáscara | — |
| Avellana | avellanas, avellana molida, harina de avellana | frutos de cáscara | — |
| Cacahuete | cacahuetes, maní, cacahuate, cacahuates, maníes | cacahuetes | — |
| Castaña europea | — | — | — |
| Crema de almendra | mantequilla de almendra, puré de almendra | frutos de cáscara | cacahuetes |
| Crema de cacahuete | mantequilla de cacahuete, mantequilla de maní, crema de cacahuate, mantequilla de cacahuate, manteca de maní, crema de maní | cacahuetes | — |
| Nuez | nueces, nuez de Castilla, nuez de nogal | frutos de cáscara | — |
| Nuez de Brasil | nueces de Brasil, castaña de Pará, castaña amazónica, castaña de Brasil, coquito de Brasil | frutos de cáscara | — |
| Nuez de macadamia | macadamia | frutos de cáscara | — |
| Nuez pacana | pecana, nueces pecanas, nuez pecana, pecán | frutos de cáscara | — |
| Piñón | piñones | — | — |
| Pipas de calabaza | semillas de calabaza, pepitas de calabaza, semillas de zapallo, pepas de zapallo | — | — |
| Pipas de girasol | semillas de girasol, pepas de girasol | — | — |
| Pistacho | pistachos | frutos de cáscara | — |
| Semillas de amapola | amapola, semillas de adormidera, semillas de amapola blanca | — | — |
| Semillas de chía | chía | — | — |
| Semillas de lino | linaza, lino molido, semillas de linaza | — | — |
| Semillas de sésamo | sésamo, ajonjolí, sésamo negro, sésamo tostado, gomasio | sésamo | — |
| Tahini | tahina, crema de sésamo, tahin, tehina, neri goma | sésamo | — |

### Especias y hierbas (99)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Achiote | achiote en grano, bija, onoto, urucú, annatto | — | — |
| Adobo en polvo | adobo seco, adobo puertorriqueño | — | — |
| Ají panca | ají panca seco, pasta de ají panca | — | — |
| Ajowan | ajwain, carom, semillas de carom | — | — |
| Albahaca | — | — | — |
| Albahaca tailandesa | albahaca thai, albahaca sagrada, horapha, bai krapao | — | — |
| Alcaravea | carvi, kümmel, comino alemán, comino de prado, semillas de alcaravea | — | — |
| Amchur | mango en polvo, mango verde en polvo, amchoor | — | — |
| Anís en grano | matalahúva, matalahúga, semillas de anís, anís verde | — | — |
| Anís estrellado | badiana, anís de estrella | — | — |
| Asafétida | hing, asafoetida, asafétida en polvo, asafétida compuesta | — | gluten, mostaza |
| Asafétida sin gluten | hing sin gluten, asafétida con harina de arroz | — | — |
| Azafrán | hebras de azafrán | — | — |
| Baharat | siete especias árabes, siete especias libanesas, especias baharat | — | — |
| Berbere | especias berbere, mezcla berbere | — | — |
| Bouquet garni | ramillete aromático, atado de hierbas, ramillete de hierbas | — | apio |
| Canela | canela china, casia, canela en rama, canela molida | — | — |
| Cardamomo | cardamomo verde, cardamomo negro, cardamomo molido, semillas de cardamomo, vainas de cardamomo | — | — |
| Cayena | pimienta de cayena | — | — |
| Chaat masala | chat masala, especias para chaat | — | gluten |
| Chile ancho | chile mulato, chile poblano seco | — | — |
| Chile chipotle | chipotle seco, chile morita, chipotle en polvo | — | — |
| Chile guajillo | guajillo, chile guaque | — | — |
| Chile pasilla | — | — | — |
| Cilantro | — | — | — |
| Cilantro en grano | semillas de cilantro, cilantro molido, coriandro, coriandro molido | — | — |
| Cinco especias chinas | polvo de cinco especias, five spice | — | — |
| Citronela | hierba limón, lemongrass, limonaria, zacate limón, té limón | — | — |
| Clavo | clavo de olor | — | — |
| Colorante alimentario | colorante para paella, colorante amarillo | — | — |
| Comino | comino molido, jeera | — | — |
| Culantro | recao, cilantro cimarrón, sacha culantro, chillangua, alcapate | — | — |
| Cúrcuma | palillo | — | — |
| Curry en polvo | curry de Madrás | — | gluten, apio, mostaza |
| Dukkah | duqqa, dukka | sésamo | gluten, cacahuetes, frutos de cáscara |
| Eneldo | — | — | — |
| Epazote | paico | — | — |
| Especias para kebab | especias para shawarma, condimento para kebab, especias döner | — | gluten, soja, leche, apio, mostaza |
| Especias para pinchos morunos | adobo para pinchos morunos, especias morunas | — | gluten, apio, mostaza |
| Estragón | dragoncillo | — | — |
| Flor de Jamaica | jamaica, hibisco, flor de hibisco, rosa de Jamaica, saril | — | — |
| Furikake | condimento japonés para arroz, sazonador de arroz japonés | sésamo | gluten, crustáceos, huevo, pescado, soja, leche |
| Galanga | galangal, jengibre tailandés, lengkuas | — | — |
| Garam masala | especias garam masala | — | apio, mostaza |
| Glutamato monosódico | glutamato, MSG, sal china | — | — |
| Gochugaru | chile coreano en copos, copos de chile coreano, chile coreano en polvo, guindilla coreana | — | — |
| Guindilla | chile, ají picante, chile de árbol, chile tailandés, chile ojo de pájaro, guindilla seca | — | — |
| Hierbabuena | yerbabuena | — | — |
| Hierbas provenzales | hierbas de Provenza | — | — |
| Hoja de pandan | pandan, pandano, extracto de pandan | — | — |
| Hojas de curry | hoja de curry, curry leaves, kadi patta | — | — |
| Hojas de fenogreco | kasuri methi, methi, hojas de alholva | — | — |
| Hojas de lima kaffir | hojas de lima makrut, lima kaffir, combava, hojas de lima keffir | — | — |
| Huacatay | pasta de huacatay | — | — |
| Jengibre | kion | — | — |
| Laurel | hoja de laurel | — | — |
| Levadura de cerveza en copos | levadura de cerveza en polvo, levadura de cerveza desamargada | — | gluten, sulfitos |
| Levadura nutricional | levadura nutricional en copos, copos de levadura nutricional | — | gluten |
| Lima seca | limón negro, loomi, lima negra, limón seco persa, limón omaní | — | — |
| Mejorana | mayorana | — | — |
| Menta | — | — | — |
| Merkén | merquén | — | — |
| Mezcla de especias para chili | chili powder, chili en polvo, especias para chili con carne | — | gluten |
| Mostaza en grano | semillas de mostaza, mostaza negra en grano, mostaza marrón en grano, mostaza amarilla en grano, rai | mostaza | — |
| Mostaza en polvo | harina de mostaza, mostaza molida, mostaza inglesa en polvo | mostaza | gluten |
| Nuez moscada | — | — | — |
| Ñora | ñoras, pimiento de bola | — | — |
| Orégano | — | — | — |
| Panch phoron | panch phoran, cinco especias bengalíes, cinco especias indias | mostaza | — |
| Pasta de achiote | achiote en pasta, recado rojo | — | gluten |
| Perejil | — | — | — |
| Pimentón dulce | paprika, ají de color, pimentón de la Vera, pimentón ahumado | — | — |
| Pimentón picante | — | — | — |
| Pimienta blanca | pimienta blanca molida | — | — |
| Pimienta de Alepo | pul biber, chile de Alepo, copos de chile turco, urfa biber, isot | — | — |
| Pimienta de Sichuan | pimienta china, pimienta de Szechuan, hua jiao | — | — |
| Pimienta negra | pimienta | — | — |
| Pimienta rosa | pimienta rosada, bayas rosas, falsa pimienta | — | — |
| Pimiento choricero | pimientos choriceros, carne de pimiento choricero, pulpa de pimiento choricero | — | — |
| Ras el hanout | raselhanout, especias marroquíes, especias para cuscús | — | soja, apio, mostaza |
| Romero | — | — | — |
| Sal | — | — | — |
| Sal de apio | sal con apio, celery salt | apio | — |
| Sal negra india | kala namak, sal negra del Himalaya | — | sulfitos |
| Salvia | hojas de salvia | — | — |
| Sambar masala | especias para sambar, sambar en polvo, sambar powder | — | gluten, mostaza |
| Sazonador cajún | especias cajún, mezcla cajún, cajun seasoning | — | apio, mostaza |
| Sazonador para paella | condimento para paella, especias para paella | — | crustáceos, pescado, moluscos |
| Sazonador para tacos | taco seasoning, especias para tacos, sazonador para fajitas | — | gluten, soja, leche |
| Semillas de fenogreco | fenogreco, alholva, fenogreco molido, methi dana | — | — |
| Semillas de hinojo | hinojo en grano, saunf, semilla de hinojo | — | — |
| Semillas de nigella | kalonji, ajenuz, neguilla, nigella | — | — |
| Shichimi togarashi | shichimi, siete especias japonesas, nanami togarashi | sésamo | — |
| Shiso | perilla, hojas de perilla, kkaennip, ohba | — | gluten, pescado, soja |
| Tandoori masala | especias tandoori, tandoori en polvo, mezcla tandoori | — | apio, mostaza |
| Tomillo | — | — | — |
| Vainilla | extracto de vainilla, esencia de vainilla, vaina de vainilla, aroma de vainilla, pasta de vainilla | — | — |
| Zaatar | za'atar, zatar, mezcla zaatar | sésamo | gluten, cacahuetes, frutos de cáscara |
| Zumaque | sumac, sumaq, zumaque molido | — | — |

### Salsas, aceites, caldos y conservas (171)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Aceite crujiente de guindilla | chili crisp, crujiente de chile, chile crujiente en aceite | — | gluten, cacahuetes, soja, sésamo |
| Aceite de cacahuete | aceite de maní, aceite de cacahuate | cacahuetes | — |
| Aceite de coco | manteca de coco, grasa de coco | — | — |
| Aceite de dendé | dendé, aceite de palma rojo | — | — |
| Aceite de girasol | aceite de maravilla | — | — |
| Aceite de guindilla chino | aceite de chile, chili oil, aceite de ají | — | gluten, cacahuetes, soja, sésamo |
| Aceite de mostaza | aceite de semillas de mostaza, sarson ka tel | mostaza | — |
| Aceite de nuez | aceite de nueces | frutos de cáscara | — |
| Aceite de oliva | aceite de oliva virgen extra, AOVE, aceite de oliva suave | — | — |
| Aceite de sésamo | aceite de ajonjolí | sésamo | — |
| Aceite de soja | aceite de soya | — | soja |
| Aceite de trufa | aceite trufado, aceite de trufa blanca, aceite de trufa negra | — | — |
| Aceituna | aceitunas, olivas, aceitunas negras, aceitunas verdes | — | pescado |
| Aceitunas rellenas de anchoa | aceituna rellena de anchoa, olivas rellenas de anchoa | pescado | — |
| Alcachofas en conserva | alcachofas en lata, corazones de alcachofa, alcachofas de bote | — | — |
| Alcaparra | alcaparras | — | sulfitos |
| Alioli | allioli, ajoaceite, all i oli | — | huevo, leche, mostaza |
| Baba ganoush | mutabal, moutabal, baba ghanoush, crema de berenjena árabe | sésamo | huevo, leche, mostaza |
| Base para caldo de ramen | caldo de ramen concentrado, sopa de ramen concentrada, base de ramen | — | gluten, crustáceos, pescado, soja, leche, apio, sésamo, moluscos |
| Bechamel | salsa bechamel, besamel, salsa besamel, salsa blanca | leche | gluten |
| Caldo de camarón en polvo | consomé de camarón, cubo de camarón, caldo de gambas en polvo | crustáceos | gluten, soja, leche |
| Caldo de carne | caldo de ternera, caldo de res, fondo oscuro, fondo de ternera, caldo de cocido | — | gluten, soja, leche, apio |
| Caldo de marisco | fumet de marisco, fondo de marisco | crustáceos | gluten, pescado, soja, apio, moluscos |
| Caldo de pescado | fumet, fumet de pescado | pescado | gluten, crustáceos, soja, apio, moluscos |
| Caldo de pollo | — | — | gluten, huevo, soja, leche, apio |
| Caldo de verduras | — | — | gluten, soja, leche, apio |
| Cebolla frita crujiente | cebolla crujiente, chalota frita, bawang goreng, birista, cebolla frita en escamas | — | gluten, soja |
| Champiñones en conserva | champiñones en lata, champiñones laminados en conserva | — | sulfitos |
| Chimichurri | — | — | sulfitos |
| Chipotle en adobo | chipotles en adobo, chipotle adobado, chipotle en lata | — | — |
| Chucrut | sauerkraut, choucroute, col fermentada, col agria, repollo agrio | — | sulfitos |
| Chunjang | pasta de soja negra coreana, pasta para jajangmyeon, salsa jajang | gluten, soja | leche, moluscos |
| Chutney de mango | mango chutney, chutney dulce de mango | — | gluten, mostaza, sulfitos |
| Crema de champiñones en lata | sopa crema de champiñones, crema de champiñones condensada, crema de hongos en lata | gluten, leche | soja |
| Crema de coco | crema de coco azucarada | — | sulfitos |
| Crema de vinagre balsámico | crema balsámica, reducción de balsámico, glasa de balsámico, crema de Módena | — | sulfitos |
| Curry japonés en pastillas | roux de curry japonés, curry japonés, pastillas de curry japonés, curry japonés en bloque | gluten | cacahuetes, soja, leche, apio, mostaza, sésamo |
| Dashi | caldo dashi, caldo japonés, dashi de bonito | pescado | gluten, soja |
| Dashi de kombu | dashi vegano, dashi vegetal, caldo de kombu | — | gluten, soja, leche |
| Dashi en polvo | dashi instantáneo, hondashi, dashi granulado | pescado | gluten, soja, leche |
| Demi-glace | demiglace, media glasa, salsa demi-glace | — | gluten, soja, leche, apio, sulfitos |
| Doenjang | pasta de soja coreana, pasta de soja fermentada coreana, miso coreano | soja | gluten, crustáceos, pescado, moluscos |
| Doubanjiang | toban djan, pasta de habas picante, pasta de habas y chile, dou ban jiang | — | gluten, soja, sésamo |
| Encurtido indio | achar, pickle indio, encurtido de lima indio, encurtido de mango indio, lime pickle | — | gluten, mostaza, sésamo, sulfitos |
| Espárragos blancos en conserva | espárragos en lata, espárragos de bote, espárragos de Navarra | — | — |
| Gochujang | pasta de chile coreana, pasta picante coreana, pasta de ají coreana | soja | gluten |
| Guacamole | guacamol, guasacaca | — | huevo, leche, sulfitos |
| Guindillas en vinagre | piparras, guindillas encurtidas, guindilla de Ibarra | — | sulfitos |
| Harissa | pasta harissa, salsa harissa, pasta de guindilla tunecina | — | — |
| Hatcho miso | mame miso, miso de soja, miso puro de soja | soja | gluten |
| Hojas de parra | hojas de vid, hojas de uva, hoja de parra | — | sulfitos |
| Hummus | humus | sésamo | — |
| Humo líquido | liquid smoke, aroma de humo líquido | — | soja |
| Jalapeños encurtidos | jalapeños en escabeche, jalapeños en vinagre, chiles en vinagre, chiles en escabeche | — | sulfitos |
| Jengibre encurtido | gari, jengibre para sushi, beni shoga | — | sulfitos |
| Jugo de tomate y almeja | zumo de tomate y almeja | moluscos | — |
| Kecap manis | ketjap manis, salsa de soja dulce, soja dulce indonesia | gluten, soja | sulfitos |
| Ketchup | catsup | — | apio |
| Kimchi | col china fermentada, kimchi de col, kkakdugi | — | gluten, crustáceos, pescado, soja, sésamo, moluscos |
| Kimchi vegano | kimchi sin pescado, kimchi vegetariano | — | gluten, soja, sésamo |
| Limón encurtido | limón en salmuera, limón marroquí, limón en conserva, limones encurtidos, limón beldi | — | sulfitos |
| Manteca vegetal | grasa vegetal, shortening | — | — |
| Mayonesa | mahonesa | huevo | mostaza |
| Mayonesa japonesa | mayonesa Kewpie | huevo | gluten, mostaza |
| Mayonesa vegana | — | — | soja, mostaza |
| Melaza de granada | sirope de granada, salsa de granada, nar eksisi, reducción de granada | — | — |
| Miso | pasta de miso, miso blanco, shiro miso, miso rojo, aka miso, miso de arroz | soja | gluten, pescado |
| Miso con dashi | dashi miso, dashi iri miso, akadashi miso | pescado, soja | gluten |
| Miso de cebada | mugi miso | gluten, soja | — |
| Mojo picón | mojo rojo, mojo verde, mojo canario | — | gluten, frutos de cáscara |
| Mole en pasta | mole poblano, pasta de mole, mole rojo, mole negro | — | gluten, cacahuetes, soja, frutos de cáscara, sésamo |
| Mostaza | mostaza de Dijon, mostaza amarilla, mostaza americana, mostaza antigua, mostaza a la antigua, mostaza inglesa, mostaza alemana, karashi, mostaza japonesa | mostaza | gluten, sulfitos |
| Mostaza encurtida china | zha cai, ya cai, hojas de mostaza encurtidas | mostaza | gluten, soja, sésamo, sulfitos |
| Pasta de ají amarillo | ají amarillo en pasta, ají amarillo molido | — | — |
| Pasta de ajo y jengibre | pasta de jengibre y ajo, pasta de jengibre, ginger garlic paste | — | sulfitos |
| Pasta de chile tailandesa | nam prik pao, mermelada de chile tailandesa, thai chili paste | — | gluten, crustáceos, pescado, soja |
| Pasta de curry amarillo | curry amarillo tailandés, curry amarillo | — | gluten, crustáceos, pescado, mostaza |
| Pasta de curry india | pasta tikka masala, pasta tandoori, pasta madras, pasta korma, pasta de curry indio | — | leche, frutos de cáscara, mostaza |
| Pasta de curry massaman | curry massaman, pasta massaman, curry musulmán tailandés | — | crustáceos, pescado, cacahuetes, mostaza |
| Pasta de curry panang | curry panang, curry penang, pasta panang | — | crustáceos, pescado, cacahuetes |
| Pasta de curry rojo | curry rojo tailandés, curry rojo | — | crustáceos, pescado, soja |
| Pasta de curry verde | curry verde tailandés, curry verde | — | crustáceos, pescado, soja |
| Pasta de gambas fermentada | pasta de camarón, belacan, terasi, kapi, bagoong alamang | crustáceos | pescado |
| Pasta de pescado fermentado | bagoong isda, mam nem, pla ra, padaek, prahok | pescado | — |
| Pasta de pimiento turca | biber salçasi, pasta de pimiento rojo, concentrado de pimiento | — | — |
| Pasta de sésamo china | zhimajiang, zhi ma jiang, pasta de sésamo tostado | sésamo | cacahuetes |
| Pasta de soja amarilla | salsa de soja amarilla, yellow bean sauce, tao jiew, taucu, huangdoujiang | soja | gluten |
| Pasta de tamarindo | tamarindo, pulpa de tamarindo, concentrado de tamarindo, imli | — | sulfitos |
| Pasta de tom yum | tom yum, pasta para sopa tom yum | — | crustáceos, pescado |
| Pasta dulce de trigo fermentado | tianmianjiang, tian mian jiang, sweet bean sauce, pasta dulce de harina | gluten | soja, sésamo |
| Pastilla de caldo | cubito de caldo, cubo de caldo, caldo en polvo, consomé en polvo, caldo de pollo en polvo, caldo en cubitos | — | gluten, huevo, soja, leche, apio |
| Pastilla de caldo de pescado | cubito de caldo de pescado, cubito de pescado, cubito de marisco | pescado | gluten, crustáceos, soja, leche, apio, moluscos |
| Pepinillo | pepinillos, pepinillos en vinagre, cornichones, pepinillos agridulces, pepinillos en salmuera | — | apio, mostaza, sulfitos |
| Pesto | salsa pesto, pesto genovés, pesto verde, pesto de albahaca | leche | huevo, frutos de cáscara |
| Pesto rojo | pesto rosso, pesto de tomate seco | — | huevo, leche, frutos de cáscara, sulfitos |
| Pimiento del piquillo | pimientos del piquillo, pimientos asados en conserva, pimiento morrón en conserva | — | — |
| Pipián | pipián verde, pasta de pipián | — | gluten, cacahuetes, frutos de cáscara, sésamo |
| Rayu | la-yu, aceite de sésamo picante, aceite picante japonés | sésamo | gluten, soja, frutos de cáscara |
| Relish de pepinillo | relish, relish de pepinillos, pickle relish | — | apio, mostaza, sulfitos |
| Salsa agridulce | salsa agridulce china, sweet and sour sauce | — | gluten, soja, apio |
| Salsa barbacoa | salsa bbq, salsa barbecue | — | gluten, pescado, soja, apio, mostaza |
| Salsa boloñesa | boloñesa, salsa bolognesa, ragú, ragú a la boloñesa | — | gluten, soja, leche, apio, sulfitos |
| Salsa brava | salsa para patatas bravas | — | gluten, huevo, leche, mostaza |
| Salsa buffalo | salsa búfalo, salsa para alitas, buffalo sauce | — | huevo, leche |
| Salsa bulgogi | salsa para barbacoa coreana, marinada coreana, salsa galbi, salsa yakiniku | gluten, soja | sésamo |
| Salsa carbonara | carbonara | leche | gluten, huevo |
| Salsa César | aderezo césar, aliño césar | — | gluten, huevo, pescado, soja, leche, mostaza |
| Salsa char siu | char siu, marinada char siu | gluten, soja | sésamo |
| Salsa de chile dulce | sweet chili, salsa tailandesa dulce, salsa de guindilla dulce, nam chim kai | — | gluten, pescado, soja, sulfitos |
| Salsa de ciruela | salsa china de ciruelas, plum sauce | — | gluten, soja, sésamo |
| Salsa de kimchi | base para kimchi, kimchi no moto, pasta para kimchi | — | gluten, crustáceos, pescado, soja, moluscos |
| Salsa de ostras | salsa de ostión, salsa de ostiones | moluscos | gluten, pescado, soja |
| Salsa de pescado | nam pla, nuoc mam, patis, salsa de pescado tailandesa | pescado | gluten |
| Salsa de rábano picante | crema de rábano picante, salsa raifort, salsa de raiforte | — | huevo, leche, mostaza, sulfitos |
| Salsa de sésamo japonesa | goma dare, aliño de sésamo tostado, aderezo de sésamo japonés, salsa goma | soja, sésamo | gluten, huevo, pescado, mostaza |
| Salsa de soja | salsa de soya, sillao, salsa china, salsa de soja clara, salsa de soja oscura, shoyu, ganjang | gluten, soja | — |
| Salsa de soja coreana para sopa | guk ganjang, joseon ganjang, soja para sopa | soja | gluten |
| Salsa de soja negra fermentada | salsa de judías negras, salsa de ajo y judía negra, black bean sauce | soja | gluten, sésamo |
| Salsa de soja sin gluten | soja sin trigo | soja | — |
| Salsa hoisin | hoisin | soja | gluten, mostaza, sésamo |
| Salsa holandesa | holandesa, salsa hollandaise | huevo, leche | gluten, soja, mostaza |
| Salsa huancaína | crema huancaína, salsa a la huancaína | leche | gluten, huevo, soja |
| Salsa korma | curry korma, salsa de curry korma | — | leche, frutos de cáscara, mostaza |
| Salsa macha | — | — | cacahuetes, frutos de cáscara, sésamo |
| Salsa mexicana | salsa roja mexicana, salsa para tacos, salsa taquera, pico de gallo | — | — |
| Salsa napolitana | salsa pomodoro, salsa arrabbiata, salsa de tomate para pasta | — | huevo, leche, apio |
| Salsa okonomiyaki | okonomi sauce, salsa para okonomiyaki, salsa takoyaki | soja | gluten, pescado, apio, moluscos |
| Salsa picante | hot sauce, salsa de habanero | — | mostaza, sulfitos |
| Salsa ponzu | ponzu, soja cítrica | gluten, soja | pescado |
| Salsa ranch | aderezo ranch, ranch | leche | huevo, mostaza |
| Salsa romesco | romesco, salsa de calçots, salvitxada | frutos de cáscara | gluten, sulfitos |
| Salsa rosa | salsa golf, salsa cóctel | huevo | gluten, pescado, leche, apio, mostaza |
| Salsa satay | salsa de cacahuete, salsa saté, bumbu kacang | cacahuetes | gluten, crustáceos, pescado, soja |
| Salsa shacha | sa cha, pasta shacha, salsa sacha taiwanesa | crustáceos, pescado | gluten, cacahuetes, soja, sésamo |
| Salsa tártara | salsa tartar, tártara | huevo | gluten, pescado, leche, apio, mostaza, sulfitos |
| Salsa teriyaki | teriyaki | gluten, soja | sésamo, sulfitos |
| Salsa tikka masala | salsa butter chicken, salsa makhani | — | leche, frutos de cáscara, mostaza |
| Salsa tonkatsu | salsa katsu, salsa para tonkatsu | — | gluten, pescado, soja, apio |
| Salsa unagi | salsa kabayaki, salsa para anguila, salsa de anguila | gluten, soja | pescado |
| Salsa vegetariana de ostras | salsa de ostras vegana, salsa de ostras vegetal, salsa de setas china | soja | gluten, apio |
| Salsa verde mexicana | salsa de tomatillo, salsa taquera verde | — | — |
| Salsa Worcestershire | salsa inglesa, salsa Perrins | — | gluten, pescado, soja, apio, mostaza, sulfitos |
| Salsa XO | XO | crustáceos, moluscos | gluten, pescado, soja |
| Salsa yakisoba | salsa para yakisoba | soja | gluten, pescado, apio, moluscos |
| Sambal con pasta de gambas | sambal terasi, sambal belacan, sambal badjak, sambal trassi | crustáceos | gluten, sulfitos |
| Sambal oelek | sambal ulek, pasta de guindilla indonesia | — | sulfitos |
| Sazonador líquido | jugo sazonador, salsa sazonadora, condimento líquido | — | gluten, soja, sulfitos |
| Sriracha | salsa sriracha | — | sulfitos |
| Ssamjang | salsa coreana para carne, pasta coreana para barbacoa | soja | gluten, cacahuetes, frutos de cáscara, sésamo |
| Takuan | danmuji, rábano amarillo encurtido, daikon encurtido, nabo encurtido japonés | — | gluten, soja, sulfitos |
| Tapenade | paté de aceitunas, olivada, paté de olivas, pasta de aceitunas | — | pescado, frutos de cáscara, mostaza, sulfitos |
| Taramasalata | taramosalata, tarama, crema de huevas | pescado | gluten, huevo, leche |
| Tomate concentrado | concentrado de tomate, pasta de tomate, extracto de tomate | — | — |
| Tomate frito | — | — | — |
| Tomate pelado en conserva | tomates pelados, tomate entero pelado, tomate San Marzano, tomate perita en lata | — | — |
| Tomate seco | tomates secos, tomate deshidratado, tomates secos en aceite, tomate seco en aceite | — | sulfitos |
| Tomate triturado | puré de tomate, passata, passata de tomate, tomate tamizado, tomate natural triturado, tomate pelado, tomate en lata | — | — |
| Toum | crema de ajo libanesa, salsa de ajo libanesa | — | huevo, leche |
| Tsuyu | mentsuyu, salsa para soba, salsa para tempura, tentsuyu | gluten, pescado, soja | — |
| Tzatziki | satziki, salsa de yogur y pepino, salsa griega de yogur | leche | huevo |
| Umeboshi | ciruela encurtida japonesa, pasta de umeboshi, bainiku, ciruela umeboshi | — | gluten, pescado, soja |
| Vinagre balsámico | aceto balsámico, vinagre de Módena, vinagre balsámico blanco, vinagre balsámico de Módena | — | sulfitos |
| Vinagre blanco | vinagre de alcohol, vinagre destilado, vinagre de caña | — | — |
| Vinagre de arroz | vinagre blanco de arroz, rice vinegar, vinagre japonés, komezu, vinagre de vino de arroz | — | gluten, sulfitos |
| Vinagre de Jerez | — | — | sulfitos |
| Vinagre de malta | vinagre inglés, vinagre de cebada | gluten | — |
| Vinagre de manzana | vinagre de sidra | — | sulfitos |
| Vinagre de vino | vinagre de vino tinto, vinagre de vino blanco | — | sulfitos |
| Vinagre negro chino | vinagre de Chinkiang, vinagre de Zhenjiang | gluten | — |
| Vinagre para sushi | vinagre de arroz sazonado, sushizu, aliño para arroz de sushi | — | gluten, pescado |
| Wasabi | pasta de wasabi, wasabi en polvo | — | leche, mostaza |

### Dulces y repostería (72)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Agar-agar | kanten, gelatina vegetal | — | — |
| Agua de azahar | agua de flor de azahar, agua de flor de naranjo, mazaher | — | — |
| Agua de rosas | agua de rosa, agua de rosas alimentaria, gulab jal | — | — |
| Anko | pasta de judía roja, pasta de azuki, pasta dulce de judías rojas | — | — |
| Azúcar | azúcar blanco, azúcar blanca, azúcar granulada | — | — |
| Azúcar de palma | gula melaka, gula jawa, azúcar de palmera, azúcar de coco | — | sulfitos |
| Azúcar glas | azúcar glasé, azúcar impalpable, azúcar flor, azúcar en polvo, azúcar glass, azúcar lustre | — | gluten |
| Azúcar moreno | azúcar mascabado, azúcar morena, azúcar rubia, azúcar negra | — | — |
| Barquillo | barquillos, cucurucho de helado, cono de helado | gluten | huevo, soja, leche |
| Base de bizcocho | plancha de bizcocho, bizcocho genovés, bizcochuelo | gluten, huevo | soja, leche |
| Bicarbonato | bicarbonato de sodio, bicarbonato sódico, soda para hornear | — | — |
| Bizcochos de soletilla | soletillas, melindros, savoiardi, galletas de champaña, bizcotelas | gluten, huevo | leche |
| Cacao puro en polvo | cocoa sin azúcar, cacao desgrasado | — | — |
| Cacao soluble | cacao azucarado, cacao instantáneo, cacao en polvo azucarado | — | gluten, soja, leche |
| Cajeta | cajeta de Celaya, dulce de leche de cabra | leche | — |
| Caramelo líquido | caramelo para flan | — | — |
| Chocolate a la taza | chocolate para taza, cacao a la taza | — | gluten, soja, leche |
| Chocolate blanco | — | leche | soja |
| Chocolate con leche | — | leche | soja, frutos de cáscara |
| Chocolate de mesa | chocolate mexicano, chocolate de tablilla, tablilla de chocolate | — | soja, leche, frutos de cáscara |
| Chocolate negro | chocolate amargo, chocolate oscuro, chocolate semiamargo, chocolate fondant, cobertura de chocolate negro, chocolate para postres | — | soja, leche |
| Chocolate vegano | chocolate sin leche, chocolate con leche vegano, chocolate blanco vegano | — | gluten, soja, frutos de cáscara |
| Cobertura sabor chocolate | sucedáneo de chocolate, baño de repostería, chocolate para bañar | — | soja, leche |
| Crema de cacao y avellanas | crema de chocolate y avellanas, crema de chocolate para untar, crema de cacao para untar | frutos de cáscara | cacahuetes, soja, leche |
| Crema de pistacho | crema de pistacho para untar, crema untable de pistacho | frutos de cáscara | soja, leche |
| Cuajada en polvo | preparado para cuajada, sobre de cuajada, sobres de cuajada | — | leche |
| Delicias turcas | lokum, delicia turca, rahat lokum | — | gluten, frutos de cáscara |
| Dulce de cabello de ángel | confitura de cidra, confitura de cabello de ángel | — | sulfitos |
| Dulce de leche | arequipe, manjar | leche | — |
| Dulce de membrillo | carne de membrillo, ate de membrillo | — | sulfitos |
| Extracto de almendra | esencia de almendra, aroma de almendra, aroma de almendra amarga | — | frutos de cáscara |
| Extracto de malta | malta de cebada, jarabe de malta, sirope de malta, malta en polvo | gluten | — |
| Fideos de chocolate | virutas de chocolate, granillo de chocolate, lluvia de chocolate, granas de chocolate | — | gluten, soja, leche |
| Fideos de colores | sprinkles, lluvia de colores, grageas de colores, anisitos, granas de colores | — | gluten, soja, leche |
| Fondant | pasta de azúcar, fondant extendido, masa fondant | — | huevo, soja, leche |
| Fruta escarchada | fruta confitada, fruta abrillantada, frutas cristalizadas | — | sulfitos |
| Galletas de chocolate rellenas | galletas de cacao rellenas de crema, galletas negras rellenas de crema | gluten | soja, leche |
| Galletas digestive | galletas digestivas | gluten | soja, leche, sulfitos |
| Galletas maría | galletas tostadas | gluten | huevo, soja, leche, sulfitos |
| Galletas sin gluten | galletas sin TACC, galletas maría sin gluten | — | gluten, huevo, soja, leche, altramuces |
| Galletas speculoos | speculoos, speculaas, galletas caramelizadas, galletas belgas de canela | gluten | soja, leche, frutos de cáscara |
| Gelatina | láminas de gelatina, cola de pescado, grenetina, colapez, gelatina sin sabor, gelatina en polvo | — | pescado |
| Goma xantana | xantana, goma xantan | — | — |
| Halva de sésamo | halawa, halva de tahini, halva turca | sésamo | huevo, soja, leche, frutos de cáscara |
| Jarabe de arroz | sirope de arroz, ssalyeot, jocheong, melaza de arroz | — | gluten |
| Jarabe de maíz | sirope de maíz, miel de maíz, corn syrup | — | — |
| Levadura de panadero | levadura fresca, levadura seca, levadura prensada, levadura instantánea, levadura de pan | — | gluten |
| Levadura química | polvo de hornear, polvos de hornear, polvo para hornear, impulsor, impulsor químico, levadura en polvo | — | gluten |
| Levadura química sin gluten | polvo de hornear sin gluten, polvo de hornear sin TACC | — | — |
| Mazapán de almendra | mazapán de Toledo, pasta de mazapán | frutos de cáscara | huevo |
| Mazapán de cacahuete | mazapán de cacahuate, mazapán mexicano | cacahuetes | — |
| Mermelada | confitura | — | sulfitos |
| Miel | miel de abeja | — | — |
| Miel de caña | melaza de caña, melado de caña, melaza | — | sulfitos |
| Nubes de azúcar | nubes, malvaviscos, marshmallows, masmelos, angelitos | — | gluten, huevo |
| Oblea de repostería | papel de oblea, oblea para turrón, obleas para turrón | — | gluten |
| Panela de caña | piloncillo, papelón, chancaca, rapadura, raspadura | — | — |
| Pasta de guayaba | dulce de guayaba, ate de guayaba, goiabada, bocadillo de guayaba, bocadillo veleño | — | — |
| Pasta de pistacho | pistacho en pasta, puré de pistacho | frutos de cáscara | — |
| Pepitas de chocolate | chips de chocolate, chispas de chocolate, gotas de chocolate | — | soja, leche |
| Polvorón | polvorones | gluten | soja, leche, frutos de cáscara, sésamo |
| Praliné | praliné de avellana, praliné de almendra, pasta de praliné | frutos de cáscara | soja, leche |
| Preparado para flan | flan en polvo, flan de sobre, sobre de flan, polvo para flan | — | gluten, huevo, leche |
| Psyllium | cáscara de psyllium, psilio, plantago ovata, ispágula | — | — |
| Salsa de caramelo | toffee, salsa de toffee, caramelo salado, crema de caramelo | leche | soja |
| Sirope de agave | miel de agave, jarabe de agave, néctar de agave | — | — |
| Sirope de arce | jarabe de arce, miel de maple, jarabe de maple, miel de arce | — | sulfitos |
| Sirope de dátil | melaza de dátil, silan, miel de dátil, jarabe de dátil | — | — |
| Sirope de glucosa | glucosa, jarabe de glucosa, glucosa líquida | — | sulfitos |
| Sirope de maltosa | maltosa, jarabe de maltosa, maltosa china | — | gluten |
| Turrón de Alicante | turrón duro | huevo, frutos de cáscara | gluten |
| Turrón de Jijona | turrón blando | huevo, frutos de cáscara | cacahuetes, soja |

### Bebidas para cocinar (31)

| Ingrediente | También se busca como | Contiene | Según la marca |
| --- | --- | --- | --- |
| Agua | — | — | — |
| Amaretto | licor de almendras, licor amaretto | — | frutos de cáscara |
| Bebida de malta | refresco de malta, malta sin alcohol | gluten | — |
| Brandy | coñac, cognac, armagnac, armañac | — | sulfitos |
| Café | café soluble, café instantáneo | — | — |
| Cava | champán, champaña, vino espumoso, champagne, prosecco, espumante | sulfitos | — |
| Cerveza | cerveza negra, cerveza rubia, cerveza stout, cerveza sin alcohol | gluten | leche |
| Cerveza sin gluten | — | — | gluten |
| Chicha de jora | — | — | gluten |
| Crema de whisky | licor de crema de whisky, crema irlandesa, licor irlandés de crema | leche | — |
| Horchata de chufa | horchata valenciana, orxata | — | — |
| Kéfir de agua | tibicos | — | — |
| Licor de anís | anís dulce, anís seco, anisete, aguardiente anisado | — | — |
| Licor de naranja | triple seco, triple sec, curaçao | — | — |
| Marsala | vino de Marsala, vino Marsala | sulfitos | — |
| Matcha | té matcha, té verde en polvo | — | — |
| Mirin | hon mirin, aji mirin, vino dulce de arroz, mirim | — | — |
| Pisco | — | — | — |
| Ron | ron blanco, ron añejo, ron tostado | — | — |
| Sake | sake para cocinar, vino de arroz japonés, ryorishu | — | — |
| Sidra | — | sulfitos | — |
| Tequila | mezcal | — | — |
| Vermut | vermú, vermouth, vermut blanco, vermut rojo | sulfitos | — |
| Vino blanco | vino seco | sulfitos | — |
| Vino blanco de arroz chino | mijiu, michiu, vino de arroz taiwanés | — | gluten |
| Vino de Jerez | jerez, fino, amontillado, oloroso, Pedro Ximénez | sulfitos | — |
| Vino de Oporto | oporto | sulfitos | — |
| Vino de Shaoxing | shaoxing, huangjiu, vino amarillo de arroz, vino chino para cocinar | gluten | — |
| Vino tinto | — | sulfitos | — |
| Vodka | — | — | — |
| Whisky | güisqui, bourbon | — | — |
