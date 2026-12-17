# Decisiones de modelado

Tipos: **Dato** (sale de un documento) · **Interpretación** (lectura razonada) · **Propuesta** (no figura en planos) · **Provisional** (supuesto pendiente de confirmar) · **Técnica**.

| # | Decisión | Motivo | Tipo |
|---|---|---|---|
| D1 | Contorno de la parcela = polígono oficial del Catastro | Exacto (657,5 m²) y coincide con el plano Addomo | Dato |
| D2 | Sistema local: origen en la esquina NO; eje **u** a lo largo del lindero norte (rumbo 99,9°); eje **v** hacia el sur | Las medidas del plano se toman paralelas al lindero N | Técnica |
| D3 | Relieve interpolado entre las curvas 43,0 / 44,0 / 45,0 del plano | Son las únicas cotas legibles | Interpretación |
| D4 | Vivienda paralela al lindero N, a 3,00 m, ocupando de u = 37,8 a 55,3 m (±0,5 m) | Cotas 3,00 / 29,50 / 17,52 del plano | Dato + lectura a escala |
| D5 | Medidas interiores del plano de cotas; ante conflicto prevalece la superficie del cuadro | Coherencia | Regla |
| D6 | Alturas: 2,70 m libres bajo el panel de CLT plano (sin vigas descolgadas), cubierta a +3,05 m, albardilla a +3,20 m, forjado sanitario visto 0,45 m (fase 2) | No hay sección; la memoria indica estructura de madera laminada/CLT | **Provisional** |
| D7 | Geometría paramétrica en código a partir de `src/data/` | Blender no disponible; los cambios de plano se hacen cambiando números | Técnica |
| D8 | Plataformas explanadas: vivienda a cota 44,55 (FFL 44,90), piscina a 44,05, caseto a 43,20, con transiciones suaves | La pendiente bajo la casa (~5 %) supera la prevista en la memoria (≤ 2 %) | Interpretación |
| D9 | **Se retiran todos los árboles salvo el carballo** (níspero, frutal viejo, árbol joven, árbol pequeño, tocón) | Indicación del propietario | Dato (propietario) |
| D10 | ~~Piscina en u 24,6–32,6~~ → ver D22. Piscina 8 × 4 m, lámina a −12 cm, tarima perimetral de madera gris, ampliada hacia el sur (2,2 m) para las tumbonas | Aprobada por el propietario; estilo de la piscina de la casa Carla y Sabela de Addomo | Propuesta aprobada |
| D11 | Terraza cubierta del plano (2,50 × 5,40) con cubierta continua de la casa, 2 pilares de madera y celosía de lamas verticales al norte | Indicación del propietario, estilo de las fotos de Addomo | Interpretación |
| D12 | Caseto de **madera** (no de hormigón), 5,00 × 2,50 m (posición: ver D24): lamas verticales de pino, cubierta a un agua de chapa antracita, doble puerta de lamas y ventana alta | Indicación del propietario | Propuesta |
| D13 | Portal corredero (bastidor antracita + lamas) en el tramo recto del frente; muro blanco a ambos lados. Fase 2: hueco de 3,60 m alineado con la franja norte | Aprobado por el propietario | Propuesta aprobada |
| D14 | Adoquín gris: franja norte (aparcamiento 1), explanada este (aparcamiento 2 + entrada) y camino hasta la puerta norte | Aprobado por el propietario; plazas según el plano | Propuesta aprobada |
| D15 | Malla del lindero sur renovada con lámina de ocultación verde en el tramo de la casa y la piscina | Estado "terminado" | Propuesta |
| D16 | Carpintería exterior antracita; fachada de pino natural; techo interior de pino barnizado claro | Memoria + fotos de Addomo | Provisional (estético) |
| D17 | Reparto de sanitarios: baño 1 con ducha de 180 × 80 + inodoro + lavabo; baño 2 con bañera de 160 × 80 + bidé + inodoro + lavabo | Memoria de calidades (unidades) + plano | Interpretación |
| D18 | Armario de entrada y armario de instalaciones (aerotermia y acumulador de ACS) junto al tabique del estar; unidad exterior de aerotermia en la fachada norte | Memoria (aerotermia, ACS 200 l) | Interpretación |
| D19 | Vecinos: volúmenes simplificados con cubierta de teja a 4 aguas según la huella catastral; carpintería verde en la vivienda colindante | Catastro + Street View | Interpretación |
| D20 | Rendimiento: arbolado cercano (< 75 m) con geometría real; arbolado lejano como impostores (billboards) | Pasar de ~22 a ~45 fps | Técnica |
| D21 | **La vivienda se mantiene donde la sitúa el plano** (u 37,8–55,3; 3,00 m al lindero N). Comprobado sobre las líneas vectoriales del PDF de emplazamiento | La parcela se estrecha hacia el fondo: cada metro de retranqueo acerca el ala de dormitorios 12 cm al lindero sur, que ya está en el mínimo de 3 m | Dato + decisión del propietario |
| D22 | Piscina más allá del carballo (u 8,4–16,4), en el lateral norte de la zona trasera | Indicación del propietario | Propuesta aprobada |
| D23 | Zona de barbacoa entre la terraza cubierta y el carballo: patio de losas de granito, barbacoa de obra de granito con campana y chimenea, encimera y fregadero, mesa para 6 | Indicación del propietario | Propuesta |
| D24 | Caseto girado 90° respecto al anexo del plano: transversal a la parcela, al fondo, paralelo al lindero oeste, puerta hacia la casa | Indicación del propietario | Propuesta aprobada |
| D25 | Zona delantera: portal de 3,60 m alineado con la franja norte, adoquín en toda la franja y la explanada este, plazas del plano y coches de comprobación (se pueden ocultar) | Indicación del propietario (amplitud) sin mover la casa (D21) | Propuesta |
| D26 | Terraza descubierta corregida a x 4,32–8,24 (cotas 4,32 + 3,92); antes se solapaba 0,20 m con el ala | Revisión de cotas | Corrección |
| D27 | **Fachada de paneles de hormigón pulido gris claro** (juntas verticales cada 2,60 m), zócalo de hormigón visto, remate de chapa galvanizada; tablas verticales de pino natural solo en las paredes de las terrazas (fase 2b, indicación del propietario) | Casa de hormigón de Casanova (Addomo) | Interpretación |
| D28 | **Interior**: paredes de enlucido pintado en blanco cálido (no madera, indicación del propietario), techo de entablado de pino color miel con vigas vistas, tarima de roble claro, puertas lacadas blancas de suelo a techo; acentos: lamas de roble tras el televisor y pared del cabecero del dormitorio principal en verde salvia | Indicación del propietario («bonita y acogedora») | Propuesta |
| D29 | Mobiliario modelado en Blender por script (`blender/scripts/build_furniture.py`) con medidas reales, colocado según el mobiliario orientativo del plano; plantas y objetos CC0 de Poly Haven | Calidad y proporción reales | Técnica |
| D30 | Vivienda colindante al norte: dos plantas, cubierta a dos aguas con piñón al vial, óculo, chimenea y carpintería verde; muro blanco con pilares junto al vial. Vial sin marcas viales | Street View | Interpretación |
| D31 | Mapeo tonal AgX (en lugar de ACES), sombras suaves, oclusión ambiental N8AO en calidad alta, cielo HDRI por momento del día y modo noche con iluminación interior y de jardín | Fotorrealismo | Técnica |
| D32 | Navegación: ratón capturado (Esc lo suelta), aceleración suave, velocidad regulable (2,6 m/s por defecto), colisión por subpasos; en las correderas solo es transitable la hoja abierta | Requisitos de la fase 2 | Técnica |
| D33 | Rendimiento y estabilidad: luces fijas (cambiar de ambiente solo cambia intensidades, sin recompilar shaders), sombras estáticas recalculadas solo cuando algo cambia, cielo de fondo en JPEG (no bloquea) e iluminación con HDR de 1k, precarga en segundo plano, resolución adaptativa y recuperación si se pierde el contexto gráfico | Tirones y bloqueos al cambiar de vista o de hora (fase 2b) | Técnica |
| D34 | Se retira la lámpara de pie del centro del salón-cocina | Indicación del propietario | Dato (propietario) |
| D35 | **Vivienda según el "Plano II modificado"**: 19,44 × 5,40 con ala de dormitorios de 1,50 m; vestíbulo, vestidor, lavandería-instalaciones, tres dormitorios (el principal sin armario, con vestidor). Muros y huecos medidos sobre el PDF vectorial (núcleo de hormigón en la cara interior + 0,20 de revestimiento) y contrastados con las cotas | Nuevo plano del arquitecto | Dato |
| D36 | Casa desplazada a u 32,80–52,24 (plano de emplazamiento II): la explanada delantera pasa a unos 7 m | Plano II | Dato |
| D37 | Aparcamiento **descubierto** (no la cubierta del plano II): explanada de adoquín con dos plazas | Indicación del propietario | Dato (propietario) |
| D38 | Rocho del plano II (2,50 × 2,00) de madera, al fondo junto al lindero oeste (su posición en el plano coincide con la piscina) | Indicación del propietario | Propuesta aprobada |
| D39 | Lavandería-instalaciones: lavadora y secadora, torre de aerotermia con ACS integrada, pared técnica (módulo hidráulico, colector de suelo radiante con bombas, vaso de expansión, tuberías) según la foto de referencia | Indicación del propietario | Propuesta |
| D40 | Vestidor en U (colgar, baldas, cajonera, zapatero, espejo) y entrada sin puerta | Indicación del propietario | Propuesta |
| D41 | Césped generado en la GPU alrededor del observador (≈300 hojas/m², alturas del terreno, máscara de césped) y prado silvestre fuera de la parcela; bruma atmosférica y gradación de color | Realismo del entorno | Técnica |
| D42 | Mobiliario exportado con compresión Draco desde Blender y decodificador servido desde la web; compilación en GitHub Actions (rama de prueba) mientras Windows bloquea los módulos nativos locales | Entorno de trabajo | Técnica |
| D43 | Salón orientado al televisor: sofá de espaldas al muro parcial, mesa baja, mueble bajo y televisor de 65" en el tabique del vestíbulo (sustituye al armario de entrada) | Indicación del propietario | Propuesta |
| D44 | Puerta del dormitorio principal al final del distribuidor (x = 14,40, donde acaban sus 4,12 m): el paso del dormitorio y el baño 2 quedan dentro de la suite | Plano II + indicación del propietario | Dato |
| D45 | Sensación de amplitud sin cambiar medidas: campo de visión de 66° dentro de casa (60° fuera), paredes claras, más luz interior y vestíbulo sin armario | Indicación del propietario (pasillos agobiantes) | Técnica |

