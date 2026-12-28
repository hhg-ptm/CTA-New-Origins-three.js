/**
 * Locales de la zona: el sitio y el tipo de negocio salen de OpenStreetMap; el nombre es inventado, para no
 * usar marcas ni rótulos de nadie. Clave: elemento de OSM o, si el mapa abierto no lo trae, `@x,z` en el juego. Valor: tipo y nombre en el juego.
 */
const LIST = `
n7147113980 bank Albanca
n837777228 bank Albanca
n7147113977 bank Banco BiBa
n837777189 bank Banca Poyete
n1548625985 bank Banco Sabadía
n7147113972 bank Banco Santanar
n7147113976 bank Banco Santanar
n6309056386 bank Interbanka
n3960414198 bank CajaBanca
n7147113975 bank CajaBanca
n7183995071 bank CajaBanca
n7147113973 bank Caja Almendro
n452580412 bank Multicaja
n7147113970 bank Multicaja
n7147113971 bank Multicaja
n7147113974 bank Multicaja
n721915061 bank Multicaja
n777401990 bank Multicaja
n1293963380 pub Artemisa
n5856038385 tavern Bar La Placita
n11135805172 tavern Bar Las Verjas
n6179065116 pub Capitán Bacalao
n3166313111 pub El Patio de las Zancudas
n1292168328 pub Kontras
n3170501296 pub La Pileta
n3170501297 pub La Bahía
n3170501293 pub La Aída
n3170470139 pub Pepa Delantales
n3170501290 pub Maese Pero
n9288120449 pub Pipo
n1292158822 pub Rockbar Múnich
n6179065122 pub Dirigible
n13481970150 cafe Bar San Fulgencio
n4498041403 cafe Café Oceanía
n1685895868 cafe Café Bar Michu
n5226118121 cafe Bombonats
n6708322711 cafe Don Curro
n4498041401 bakery Horno Santa Olalla
n13723268741 cafe La Nata
n9287655305 cafe La Casa del Laminero
n5199951322 cafe Los Seis Patios
n9287681273 cafe Lola Guapa
n13723074146 cafe Monte Nevado
n13509640202 cafe Zuri Café de Tueste
n1292157205 icecream Yogurísimo
n342267906 cinema Cines La Cigüeña
n4831663221 clinic Centro de Salud
n5672527784 dentist Clínica Dental El Colmillo
n13544129258 dentist Dental Sonríe Ya
n1277494889 burger BurriKing
n5279418256 pizza Fichas Pizza
n1292213672 kebab Bósforo Kebab
n1292154583 pizza TeleMasa
n10051121174 burger WikiWok Burger
n10984593182 icecream Heladería Don Agustín
n1293392093 icecream Heladería Rómulo
n420090745 pub Sala Múnich
n727339308 pharmacy Farmacia
n5226575022 pharmacy Farmacia
n727343388 pharmacy Farmacia
n10782756050 pharmacy Farmacia
n360465024 pharmacy Farmacia
n452580404 post Correo Postal
n1549541579 sandwich Mil Bocaítos
n9287712416 pub Abadía del Trébol
n9287705836 pub Crisol
n11940316969 pub Las Cuadras
n6404092154 pub La Vuelta del Cantero
n11234516723 pub La Chicha de Minerva
n13722893344 pub La Lola
n3882469590 tavern Los Pucheritos
n1292168322 pub Mañanin
n1292158827 sandwich Mil Bocaítos
n3882478721 restaurant Noveno Arte
n11780439418 restaurant Astrolabio
n12820785063 kebab Petra Kebab
n3882475189 restaurant Rivendal
n1293339308 restaurant Patio Romano
n11935545269 tavern Tapería Los Dos
n13481970149 tavern Bar En Ca Reme
n13481970148 tavern Tapería Danubio
n2707226668 restaurant Ramillete
n6179065119 restaurant Hojas Tiernas
n5013678825 restaurant Hojas Tiernas
w775713214 cafe Cafetería Pinzón
n3882475789 restaurant Los Idus
n5198761991 tavern Avalon Café y Tapas
n1293387517 cafe Café del Medio
n3170501294 restaurant Donatella
n1292154582 restaurant Restaurante La Ribera
n5198782688 restaurant El Doce y Medio
n1293388518 restaurant El Fogón de Eutimio
n10189106686 restaurant El Balcón del Obispo
n4831642722 tavern El Recluta
n1292154594 restaurant El Ganso Gris
n3170501295 burger La Esquina de la Burger
n3882466720 restaurant La Bellota
n4830392521 restaurant Jardín de Ovando
n3166312497 tavern La Quincalla
n1293387522 tavern La Corchea
n324077836 restaurant La Moctezuma
n5198761993 tavern La Barra de Tapas
n13799697657 tavern La Tomasa
n12554739195 tavern La Abuela
n9288882240 restaurant Sabor de Dehesa
n1293350828 restaurant Los Delfines
n9287693864 tavern Los Jamoneros
n2717302276 restaurant Madroñuelo
n1403524173 restaurant Mesón El Alcornoque
n1292158824 restaurant Mesón Las Bóvedas
n1293388397 restaurant Mesón San Blas
n1292213688 restaurant Mesón La Torre
n2883847201 restaurant Mesón de la Paletilla
n2883847301 restaurant Pontevedra
n3883819533 restaurant Quizás
n1403524165 restaurant Puerta del Lucero
n2883844703 tavern Punto y Gol
n5198782687 restaurant Restaurante Chino Gran Dragón
n5226520721 restaurant Restaurante Aroma
n5225046327 restaurant La Trigueña
n5224999623 restaurant La Tallarinella
n5198761992 restaurant Casa Fermina
n10275992447 tavern Tapería Alma y Pan
n9420268801 restaurant Shinkai Sushi
n14136925801 tavern Taberna El Rinconcino
n6179065118 tavern Tapería La Tía Tecla
n1293388396 tavern Tapería Jerónimos
n777365156 restaurant Torre de Arena
n5198761994 restaurant Trinidad y Media
n1292154591 restaurant El Cocido
n3372910763 office Consulado
n14366608421 office Jefatura de Tráfico
n13181987748 office Gestión Sanitaria
n8462932497 office Abogados Solana
n5400832343 office Bufete Monteverde
n6179065115 office Cámara de Mercaderes
n11241894925 wine CerveCiervo
n12170148319 art El Ochavo Ilustración
n5226094522 bakery El Granero
n3695191087 bike Bicis La Cadena
n730765637 bike El Piñón Fijo
n9706009462 bike Ruta 200
n10621530605 bike Ciclos Radio
n14076521996 books La Puerta de Orión
n14074607828 books Librería Andrómeda
n12828911101 books Una Lectora Empedernida
n4947460249 butcher Carnicería Mostaza
n11763712741 clothes Olas y Tablas
n9528258424 clothes Bujará Moda
n14258616101 computer Megabait Informática
n734515531 store Autoservicio Los Artigas
n9589430750 super Carrefú Exprés
n9837247473 super Carrefú Exprés
n2066587620 store La Tienda del Rincón
n734515559 store Multitienda Siete y Media
n734515579 store Multitienda Los 4 Vientos
n734515566 store Multitienda Pitufina
n11135878436 store Multitienda El Chollazo
n5856516487 store Tienda 24 Horas
n10189106689 deli Embutidos Mostaza
n5246224962 deli Ibéricos Aroma
n4498180242 florist Flores Juan Clavel
n5225045833 gift Artesanía La Tinaja
w770690696 gift Azzurro Decoración
n1685895953 greengrocer Frutería La Huerta
n13923593901 hairdresser Peluquería Atenea
n745956274 hardware Ferretería El Tornillo
n745956276 hardware Ferretería La Tuerca
n9288953543 hardware Suministros Martillo
n13723130571 jewelry Joyería Carolo
w775713218 kiosk El Triciclo
n6179065120 music Música Semifusa
n4498180238 press Prensa y Revistas
n13689516563 optician Óptica Azulón
n8386729672 pastry Pastelería La Cereza
n14475232019 pastry Dulce Locura
n4540354095 perfume Perfumería Ópalo
n13723066893 fish Pescadería El Salmonete
n10971195867 shoes Pies en Venus
n10189106687 stationery Papelería Martínez
n3170501291 super Súper Noche
n1549541578 super El Arbusto
n5279353786 super Frutas y Carnes El Puerto
n10782766653 super Súper Pizarro
n10782771039 super Más o Menos
n14144331801 store Multitienda Chispa
n2615969578 super Súper Esparto
n5226110321 super Súper Esparto
n1293412996 super Súper Tambor
n3170501292 super Súper Tambor
n5310695479 super Súper Unidos
n6179065117 tea El Abrigo del Té
n6179065121 phone VozaFón
n5856516486 tobacco Estanco
n5360648423 travel Viajes Brújula
n837777209 photo Foto Cine Joaquín
n792333383 hotel Albergue Las Tejas
n12778282801 hotel Pensión El Augusto
n9528454941 hotel Hotel La Arboleda
n1237064824 hotel Hotel Alfonso XX
w385032856 hotel Hotel Foro
w59216237 hotel Gran Hotel Don Mauro
n9625684148 hotel Hostal Al-Qantir
n1237064698 hotel Hostal Orellana
w539117489 hotel Hotel La Alberca
n703722737 hotel Hotel Tajo
n1237064766 hotel Hotel Los Limoneros
n1292154585 hotel Hotel Don Rodrigo
n1293967457 hotel Hotel Hispania
w385039502 hotel Hotel Palacio del Marqués
w732767752 hotel Hotel Palacio del Indiano
w385037726 hotel Hospedería de la Villa
n729132330 cafe Churrería La Rosca
n1200629264 pharmacy Farmacia
n1673173682 pharmacy Farmacia
n2453190944 store El Anisete
n2453194611 tavern Bar El Santo
n2453759692 tavern Bar El Pasito
n2465034211 restaurant Asador El Crucero
n4138123294 super Súper Margallo
n6404092155 hairdresser Peluquería Clavel
n6404092156 bike Taller Norvicar
n6404092157 tobacco Loterías El Pellizco
n6404092158 restaurant El Escondite
n6404092159 restaurant Bar Salitas
n6404092160 stationery Papelería Deméter
n11841230169 restaurant Pica y Calla
n4524318190 hotel Hostal Don Gaspar
n4857927618 hotel La Casa Pintona
w308024062 clinic Centro de Salud
n370689078 pharmacy Farmacia
n430945068 hotel Hostal La Pampa
n598260194 restaurant Casa Orejón
n640288443 hotel Hotel Alba
n673776336 car_rental Eurocarro
n687495170 bank Banco Santanar
n727343390 pharmacy Farmacia
n1494411821 hotel Hostal El Rosedal
n2530719331 pub Carlota
n2684559127 pub Circus Noche
n2999990680 restaurant Eustaquia
n3822586205 restaurant Restaurante El Almendral
n5856516485 insurance Mutua Las Torres
n6309055484 bakery Panadería El Tango
n6309056387 greengrocer Frutería Julieta
n6309056388 supermarket La Plazuela
n6309056401 tavern Bar Yoni
n6309056402 cafe El Rincón de Ginebra
n7147113967 bank Caja Aldeana
n7147113968 bank Caja Almendro
n12387970359 lawyer Asesoría Gavilán
n13136184927 lottery Juegos El Trébol
n13667640597 furniture Muebles Reina
n13689516562 optician Óptica Más Vista
w26975034 hotel Hotel Extremeño
w34916542 clinic Centro de Salud
n4498180241 dentist Clínica Dental Molar
n380545474 restaurant Pasta e Basta
n455231003 pub La Cochera
n14163007064 super Súper Tambor
n4498180243 dentist Dental Hurtado
n4040074770 bank Iberduero Caja
n12132114629 dentist Clínica Dental Marfil
n7147113965 bank Multicaja
n4317443617 pub Tapas El Loto
n4040016876 pharmacy Farmacia
n6145748674 restaurant Taquería Los Compadres
n9837247474 super Provisiones El Rodeo
n14163007065 super Súper Tambor
n1654497498 pharmacy Farmacia
n4498180239 super Súper Tambor
n9837247475 super Provisiones Perú
n4830351323 hotel Hostal Tritón
n4830382121 tavern Bodega Tritón
n13136184930 lottery Salones La Fortuna
n6145748675 restaurant Restaurante Levante
n450674139 restaurant Un Cachito Más
n6145748676 bike La Bici Verde
n4040002971 pharmacy Farmacia
n3413078223 tavern El Bocado de Ulises
n1651772089 clinic Fisioterapia Ágil
n702743047 bakery Panadería La Miga
n6291465034 clinic Clínica Oftalmológica
n6309056394 cafe Churrería Don Germán
n5679977561 clinic Espiga Salud
n726730897 pharmacy Farmacia
n13185895279 cafe Kiosco del Lago
n3232939314 office Colegio de Ingenieros
n7147113964 bank Banco BiBa
w383029268 hardware Lerén y Marlín
n8498131916 cafe Cafetería La Meta
n13185902588 pharmacy Farmacia
n2340755850 cafe Café Bar Los Primos
n6145748672 store Antojos
n1871200303 bike Ciclos El Radio
n6145748671 bank CajaBanca
n6145748665 restaurant Pizza sobre Ruedas
n3042763945 tavern El Ventanal
n4373533989 pharmacy Farmacia
n447854965 cafe Café El Gramático
n420137317 restaurant El Zepelín
n6099351926 bakery Despacho de Pan
n6145748670 cafe Churrería La Espiral
n673776310 car_rental Alquila y Rueda
n702742959 cafe Café La Biela
n757083251 tavern Café Bar Colorín
n6099238299 pharmacy Farmacia
n6085176785 restaurant Bar Los Parterres
n7147113953 bank Multicaja
n6099238300 super Súper Marucha
n6099238301 cafe Bar El Mollete
n6099238302 tavern Bar Don Luis
n6099238303 optician Óptica Vista y Oído
n6099351927 tavern Bar Hugolino
n13722828295 restaurant Miso y Compañía
n344499812 car_rental Trigales Alquiler
n724058817 pharmacy Farmacia
n726730853 tavern Cervecería Dionisos
n726730861 super Ultramarinos Évora
n726730870 restaurant Antojo Caribeño
n726730887 pharmacy Farmacia
n726730919 cafe Churrería La Porra
n729600018 tavern Bar Otra Ronda
n738092732 pharmacy Farmacia
n745956277 hardware Ferretería El Tornillo
n2684550526 tavern Café Bar Área
n2694595493 bank Multicaja
n2694595501 hairdresser Peluquería Mechas
n4053628790 bank Caja Aldeana
n4235492054 optician Vista y Oído Finos
n4845640687 pizza Fichas Pizza
n6085173415 hairdresser Kiki Peluqueros
n6085173417 restaurant Santa Mónica
n6097066764 restaurant La Casa Grande
n6111177415 restaurant Otro Cachino
n6111177416 restaurant Casa Joaquín
n6111177417 super Súper Tambor
n6111177419 deli El Pollo Dorado
n6111177420 office Academia El Pupitre
n6133669165 super Súper Tambor
n6433972823 clinic Masajes Buenas Manos
n7147113952 bank Banca Poyete
n11738359470 store Bazar Tito
n11738359471 computer Electrochispa
n12156222926 restaurant Restaurante La Caverna
w1240152383 supermarket Aldón
n340365744 pharmacy Farmacia
n369690677 bank Caja Aldeana
n443650696 bank Unicuenta
n443653456 restaurant Bar-Restaurante El Alcotán
n448017516 tavern La Osadía
n451024384 restaurant Gastrobar Sardina
n653314697 pharmacy Farmacia
n719154504 store Dulce y Algo Más
n721915066 greengrocer Frutería El Cesto
n1214156593 deli El Pollo Feliciano
n1656039977 pharmacy Farmacia
n2089879738 hairdresser Peluquería Tijera Fina
n2395078943 clinic Veterinaria El Bigote
n3909531392 lottery Lotería La Perra Gorda
n3910397013 hairdresser Peluquería El Flequillo
n3910397858 store Abierto a Deshoras
n3910427760 office Autoescuela San Volante
n3910427761 office Academia Diez y Medio
n3995377448 travel Viajes Maleta Chica
n4147068402 clinic Veterinaria Pata Blanca
n4233775228 clinic Psicología El Diván
n4233909296 computer PC Resucita
n4233909297 hardware Ferretería La Alcayata
n4233909298 cafe Churrería El Lazo
n4233909299 store Multitienda Doña Chelo
n4233909300 perfume Estética Nube
n4233909301 hairdresser Peluquería Rulos
n4233909302 tavern Bar La Sobremesa
n4233909304 dentist Clínica Dental Muela Sana
n4233909305 butcher Carnicería El Solomillo
n4233909306 stationery Papelería Cartabón
n4233909307 cafe Café Bar Castaño
n4233909308 jewelry Joyería Rubí
n4233909309 stationery Papelería Tinta y Goma
n4233909310 clothes Mercería Ganchillo
n4233909311 stationery Copias Creativas
n4233909312 tavern El Mesón de Don Diego
n4258860220 super Súper Dehesa
n5027197957 pizza TeleMasa
n7115341086 tavern La Cantina de Xavi
n7115360786 hardware Bricolaje La Broca
n7115360787 fish La Pescadería del Barrio
n7115360886 hairdresser Peluquería Bajamar
n7115360887 greengrocer La Huerta de Martita
n9221131807 deli Asador O Galo
n11215725138 bike Taller de Bicis La Cadena
n13008762144 clinic Fisioterapia Contractura Cero
n13008762145 store Multitienda El Ratón
n13014865520 dentist Clínica Dental El Colmillo
w30254231 supermarket Mercadeña
w153048734 supermarket Súper Díaz
w260308368 furniture Muebles Zeta
w260308369 shoes Esprínter Deportes
w381270787 computer Electrocaja
w381270788 store Tienda Animalia
w381270789 supermarket Aldón
w381270791 burger BurriKing
w381547851 burger MacDonato's
w439152020 butcher Carnes El Campesino
w814907837 store D'Hogar
n323304104 burger MacDonato's
n343715488 restaurant Pinchos Lizarraga
n343715491 sandwich Panes y Compañía
n380545473 bank Banco Santanar
n463543761 bank Unicuenta
n603087025 restaurant Palacio de Bambú
n2323994986 restaurant Palacio de Bambú
n654432961 computer PC Uno Más
n675984982 tavern Casa Ferrero
n675984997 bank Unicuenta
n676867823 bank CajaBanca
n676867824 tavern Mesón Don Lanzarote
n676867839 bank CajaBanca
n687495165 books Librería Marejada
n687495174 pharmacy Farmacia
n710822817 clinic Veterinaria San Tobías
n710822854 pub El Rincón Azul
n713695461 restaurant La Casa Grande
n713695702 supermarket Supercorte
n733674337 bank Unicuenta
n738092736 pharmacy Farmacia
n738834075 pharmacy Farmacia
n745956275 hardware Ferretería Autotuerca
n1237103563 pharmacy Farmacia
n1494411822 supermarket Mercadeña
n1543149501 tavern Bar La Charca
n1543149515 tavern Bar Amapola
n1543149520 cafe Café Bar Síbaris Chico
n1651772084 clinic Centro Médico El Salto
n2322792885 bike Bicicletas Pinchazo
n4305062866 tavern Mesón El Acebuche
n6085318441 store Lavandería Burbuja
n10114872044 cafe Tapería La Libélula Azul
n10552592122 phone Mandarina Móvil
n10552592123 computer Electrochispa
n10552592124 optician Óptica Alán
n10552592125 clothes La Casa del Bolso
n10552592126 store Chuches Belmonte
n10552592130 cafe Café Dorita
n10552592131 restaurant Sushi Oriente
n10552592136 phone Yogui Móvil
n10552592137 phone Vocafón
n10552592138 store Mascotilandia
n10552592139 furniture Colchones Flexo
n11393702418 shoes Zapatos Crac
n12160461792 restaurant La Tapa Rara
n12380379188 office Asesoría Punto y Aparte
n13596394864 car Talleres Mías
w29390738 supermarket Carrefú
w32388238 hotel Hotel V Aniversario
w590548512 tavern Bar de la Asociación El Arco
w791317247 supermarket Súper Eco
w1270214837 shoes Decatrón
n712712642 sandwich Donde Antonino
n368309520 restaurant Restaurante El Mirlo
n10536915819 pharmacy Bidabotica
w1207269780 car ITV La Pegatina
n712712582 car Autos Capilla
n712712590 bike MotoDriva
n712712599 car Volbo Mavisa
n712712602 car Carcoche
n712712608 car NeoMotor
n712712623 car NeoMotor Ocasión
n11186558540 car Fordi Mavén
w1207269779 car Recambios El Tornillo
n598260841 car Neumáticos Draiver
n712712559 car Autos Susana
n712712600 car Autos Las Capas
n712712641 car Taller Diésel Barrizo
n14342225573 car Lunas Glasé
n712712634 furniture Don Mueblón
n712712644 furniture Muebles Truco
n713695369 tavern Bar La Mejosta
n713695483 tavern Bar El Mirlo Blanco
w1101565379 car Lavadero PetroOro
n9826077520 burger Hamburguesería El Gredal
w381574463 store PetroOro
n4236073889 pharmacy Farmacia
n9826077518 tavern Bar El Taponazo
n9826077519 restaurant Restaurante Los Vílchez
n13711480718 office Inmobiliaria Rubiales
n4604445218 car Automoción Valondo
n1676267183 store Multitienda El Dragón
n1874586715 store Multitienda Las Adelfillas
n9826077521 store Multitienda Los Gredos
n2252022110 store Mascotas Guau Guau
n2609199912 store Pelo a Pelo Mascotas
n3178925735 restaurant Los Siete Quejigos
n9221131808 cafe Churrería Los Siete Quejigos
w381580252 restaurant Restaurante Alegatos
n1673133318 store Multitienda La Última
w381580251 store Repsal
w30254014 clothes Oportunidades El Corte Extremeño
n472148823 bank Unicuenta
n757277980 cafe Café Bar Romerito
n772848497 tavern Mesón La Dehesilla
n287011351 store Pasarín
n287011365 store Conchita Gas
n1497896676 pharmacy Farmacia
w1329951547 pharmacy Farmacia
n757278003 cafe El Penúltimo Café
n6124805011 hardware Hierros Noches
w296422482 clinic Centro de Salud Aldea Moret
w1133251313 store Banco de Alimentos
n6124805006 computer Electrocaja
n6124805008 furniture IDEHA
n702747226 car Extracar
n1789782393 car Nisán
n1789782397 car Renó
n1789782402 car Tracsa
w1330254413 car Jonda Rajas Motor
n3001093151 car Ópel Ocasión
n14342225572 car Lunas Glasé
n4296814883 clothes Utopista Skate
n6124805007 store BigCasa
n3002750780 greengrocer Frutas del Barrio
n3004629493 greengrocer Frutería Paquita
n2694627345 hairdresser Negro y Blanco
n1497896632 supermarket El Arbusto
w1063648634 supermarket Eurospán
w1072104008 supermarket Cash El Granel
w1101565354 supermarket Mercadeña
w650043563 supermarket Unido Cash
n702742927 hotel Hotel Pasarín
n1235187554 restaurant El Buen Cuchareo
w389010854 restaurant Mesón La Laboral
w317565893 hotel Hotel Ágora
n9583705346 office Hogarería
n9583705345 office Beta Solutions
n9583705350 office Andarín
n9583705351 office Acentuar
n9583705348 office Ilusión Textil
n9583705347 office Mundolínea
n9583705344 office Próxima Vista
n4238980508 office Construcciones Hermanos Pobre
n4238980498 office Obras Hermanos Pobre
n4238980510 hardware Solares Solanilla
n4238980502 store Congelados Farmafrío
n4238980490 office Cablegráfico
n4238980513 store Tinajas El Moreno
n4238980512 office Subastón
n4238980492 store Cadenita Segunda Mano
n4799777121 store Recambios Ciudad Chica
n4238980506 store Pádel Bajo Techo
n4238905802 hardware Aire Comprimido Soplaúnte
n4238980503 butcher Carnicería La Encina Parda
n4238980497 office Grúas El Borrico
n4238980500 office Obras Dosmiluna
n4238980509 computer Redes y Enredos
n4238980495 office Turno Exprés
n4238980511 office S.A.T. Mogollinos
n4238980504 hardware Instalaciones Merche
n4238980496 office Construcciones Gracieta
n4238980507 office Pedro Valiente
n4238905794 office Reformas B&B
n4238980494 office Construcciones Lagón
n4238980499 hardware Ventanas La Romana
n4238980493 store Catering El Pajarillo
n4238980489 stationery Artes Gráficas Batanas
n4238980515 office Volumetría Proyectos
n4238980501 office Transportes Buzmán
n4238980505 store Mayorista Nusano
n4040018160 pharmacy Farmacia
n4040027694 pharmacy Farmacia
n4040044917 pharmacy Farmacia
n5672596767 pharmacy Farmacia
n729132056 pharmacy Farmacia
n1214980545 pharmacy Farmacia
n1292168310 pharmacy Farmacia
n4040044916 pharmacy Farmacia
n4498041400 pastry Obrador La Perrunilla
w775713222 florist Flores Albahaca
n9625710797 super Súper La Alacena
n13363245501 cafe Café El Portalillo
n13722870072 greengrocer Frutas Remedios
n14163007066 super Súper Tambor
n7147113982 bank Banco Santanar
n4250032801 office Sede Vecinal
n4238980514 office Montajes El Berrocal
w1330254333 car Talleres Retama
w1330254393 car Talleres Jaral
w1330254407 car Talleres Cantueso
n702743046 car Talleres Escoba
n703722752 car Talleres Tomillar
n2684535175 car Electromecánica Lima
n10552592132 lottery Lotería del Estadio
n10552824096 store Jardinería Copete
r2066462 super Lindel
@-121.6,-327.4 pub Satén
@-125.4,-320.5 pub Pub Aventura
@-129,-314 pub Karaoke Las Cuatro Notas
@-150,-303.5 pub Latidos
@-154.5,-308.4 pub El Callejón
@-184.5,-309 pub Sótano Cinco
@-172.5,-266.5 pub Tucán
@-184,-273 pub Neblina
@-201,-281.5 cafe Candil
@-209,-285.7 pub Tempus
@-236.5,-300.5 tavern La Terraza de Fleming
@-209,-314.5 pub La Moviola
@-247,-324.5 cafe El Tazón
@-267,-317.5 restaurant La Brasa Roja
@-228,-281.5 pub El Motero
@-233.5,-281 pub La Soga
@-215,-248 cafe La Mañanera
r10991979 super Lindel
r902251 super Súper Día y Medio
r10991978 super Súper Día y Medio
`;

export const LOCALES = new Map(LIST.trim().split('\n').map((row) => {
  const [id, kind, ...name] = row.split(' ');
  return [id, { kind, name: name.join(' ') }];
}));
