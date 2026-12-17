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

## Vivienda (`src/data/house.ts`) — "Plano II modificado" (dic. 2026)
- Cuerpo: **19,44 × 5,40** exterior · fachada 0,32 · tabiques 0,12. Origen (esquina NO) en u = 32,80, v = 3,00 (medido sobre el plano de emplazamiento vectorial).
- Ala de dormitorios: x 9,96–19,44, sale **1,50 m** hacia el sur (hasta 6,90).
- Terraza cubierta 2,50 × 5,40 (oeste) · acceso descubierto 1,84 × 1,00 (norte, puerta de 1,00) · rellano de salida al jardín delante de la corredera del salón (el plano II no tiene terraza descubierta).
- Estancias:

| Estancia | Libre (m) | m² del plano |
|---|---|---|
| Cocina · comedor · estar | 7,52 × 4,76 (+ paso de 0,60 al vestíbulo) | 37,25 |
| Acceso (vestíbulo) | 1,60 × 2,78 | 4,45 |
| Baño 1 · Baño 2 | 3,00 × 1,66 | 4,98 cada uno |
| Vestidor (entrada sin puerta) | 2,60 × 1,66 | 4,31 |
| Distribuidor | 4,12 × 1,00 | 4,12 |
| Lavandería · instalaciones | 2,20 × 1,86 | 4,10 |
| Dormitorio 2 · Dormitorio 3 | 3,00 × 3,36 | 10,08 cada uno |
| Dormitorio principal | 2,60 × 4,48 + paso 2,12 × 1,00 | 13,65 |

- Huecos: ventana del comedor 3,40 · corredera al jardín 2,80 · ventana de la lavandería 0,90 · fachada oeste 1,00 + corredera 1,78 a la terraza cubierta · baños 0,60 · dormitorios ~1,00 · ventana este del dormitorio principal 1,00 · puertas interiores 0,82 de paso.
- Comprobación en la escena (`tools/measure-rooms.mjs`): todas las estancias coinciden con el plano.
- Alturas (provisionales): libre 2,70 · dinteles 2,45 · cubierta +3,05 · albardilla +3,20 · forjado sanitario visto 0,45.

## Exteriores
| Elemento | Medidas |
|---|---|
| Piscina | 8,00 × 4,00, u 8,4–16,4, v 2,0–6,0, profundidad 1,45 (más allá del carballo, hacia el fondo) |
| Tarima de la piscina | u 7,2–17,4, v 1,25–7,70 |
| Patio de la barbacoa | 6,00 × 7,00 (u 23,6–29,6, v 1,6–8,6), losas de granito 60 × 40 · barbacoa de obra 2,60 × 0,75 contra el seto · mesa para 6 |
| Rocho (plano II) | 2,50 × 2,00 libres (exterior 2,40 × 2,90), de madera, al fondo junto al lindero oeste (u 0,95–3,35, v 1,9–4,8), puerta de 0,90 |
| Carballo | u 21,7, v 8,4, altura modelada 11,5 m |
| Portal | hueco de 3,60 (v 0,32–3,92) alineado con la franja norte; la hoja corre hacia el sur tras el muro. Altura 1,60 |
| Seto norte | altura 3,6, espesor 1,15 |
| Murete sur | 0,72 + malla de 1,20 |
| Muro del frente | 1,55 |
| Aparcamiento | explanada descubierta de adoquín delante de la casa (u 52,2–59,5 × v 0,8–9,9, unos 7 m de fondo), dos plazas de 5,00 × 2,50 (u 52,9–57,9) con coches de comprobación |
| Camino a la puerta | franja de adoquín junto al seto (u 40,9–52,3) |
