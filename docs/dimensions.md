# Medidas utilizadas por el modelo

Coordenadas locales en metros: **u** a lo largo del lindero norte desde la esquina NO, **v** hacia el sur. Todas las cifras viven en `src/data/`.

## Parcela (`src/data/site.ts` → `PARCEL`)

| Vértice | u | v |
|---|---|---|
| NO | 0,00 | 0,00 |
| N (quiebro) | 36,85 | −0,02 |
| NE | 59,18 | −0,07 |
| E | 59,42 | 6,69 |
| chaflán | 59,29 / 58,88 / 57,95 / 55,69 | 8,08 / 8,90 / 10,01 / 12,31 |
| SE | 54,13 | 14,31 |
| S (quiebro) | 52,01 | 14,06 |
| SO | 0,58 | 7,93 |

Superficie 657,5 m². Linderos: N 59,2 · S 53,9 · O 7,9 · E 6,7 + chaflán.

## Relieve
Curvas del topográfico: 43,0 (oeste) · 44,0 (u ≈ 30 en el lindero N, u ≈ 37 en el S) · 45,0 (frente al vial). El resto se interpola.
Explanaciones: vivienda 44,55 (suelo terminado 45,00) · patio de barbacoa 44,20 · piscina 43,45 · caseto 43,15.

## Vivienda (`src/data/house.ts`)
- Cuerpo: 17,52 × 5,40 exterior · fachada 0,32 · tabiques 0,12. Origen (esquina NO) en u = 37,80, v = 3,00.
- Ala de dormitorios: x 8,24–14,60, sale 1,83 m hacia el sur (hasta 7,23).
- Terraza cubierta 2,50 × 5,40 (oeste) · terraza descubierta 3,92 × 1,83 (sur) · acceso 1,72 × 1,00 (norte, puerta de 1,00 m).
- Estancias: cocina-comedor-estar 8,12 × 4,76 (38,35 m²) · distribuidor 5,72 × 1,60 (9,15) · baños 2,80 × 1,79 (5,02 ×2) · dormitorios 2,80 × 3,00 (8,40 ×2) · principal 2,80 × 4,76 (13,32).
- Huecos: ventana de cocina-comedor 3,40 · corredera a la terraza descubierta 2,80 · fachada oeste 0,87 + corredera de 1,69 · baños 0,60 · dormitorios 1,20 · principal 1,60 · puertas interiores 0,82 de paso.
- Alturas (provisionales): libre 2,70 bajo el panel de CLT (techo plano, sin vigas descolgadas) · dintel de ventanas y puertas exteriores 2,45 · puertas interiores de suelo a techo (memoria) · cubierta +3,05 · albardilla +3,20 · forjado sanitario visto 0,45.
- Comprobación en la escena 3D (`tools/measure-rooms.mjs`, rayos contra los paramentos): baños 2,80 × 1,75 · dormitorios de 2,80 de ancho · crujía de 4,76. Coinciden con las cotas del plano.

## Exteriores
| Elemento | Medidas |
|---|---|
| Piscina | 8,00 × 4,00, u 8,4–16,4, v 2,0–6,0, profundidad 1,45 (más allá del carballo, hacia el fondo) |
| Tarima de la piscina | u 7,2–17,4, v 1,25–7,70 |
| Patio de la barbacoa | 6,40 × 7,00 (u 27,6–34,0, v 1,6–8,6), losas de granito 60 × 40 · barbacoa de obra 2,60 × 0,75 contra el seto · mesa para 6 |
| Caseto | 5,00 × 2,50, transversal a la parcela junto al lindero oeste (u 0,95–3,45, v 1,6–6,6, girado 4,2° como el lindero), altura 2,25–2,55 |
| Carballo | u 21,7, v 8,4, altura modelada 11,5 m |
| Portal | hueco de 3,60 (v 0,32–3,92) alineado con la franja norte; la hoja corre hacia el sur tras el muro. Altura 1,60 |
| Seto norte | altura 3,6, espesor 1,15 |
| Murete sur | 0,72 + malla de 1,20 |
| Muro del frente | 1,55 |
| Aparcamientos (plano) | 1: 4,80 × 2,00 en la franja norte (u 50,4–55,2) · 2: 2,60 × 4,90 delante de la fachada este (u 56,3–58,9). Coches de comprobación de 4,40 × 1,80 |
| Zona delantera pavimentada | franja norte u 49,0–59,5 (2,2 m libres entre seto y casa) + explanada este u 55,3–59,5 × v 0,8–9,7 + camino a la puerta |
