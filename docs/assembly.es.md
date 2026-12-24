# TURTLE KEYBOARD: IMPRESIÓN Y ARMADO

Hay dos ediciones: [cama de 256 mm y cama de 180 mm](../3d/README.es.md), como la de la A1 mini. Imprime uno de cada archivo de la
carpeta que elijas, y 8 de `hinge.stl`.

## PIEZAS POR MITAD

No uses "reflejar" en el laminador: cada mitad tiene su archivo.

Edición de 256 mm:

| Archivo | Medidas | Qué es |
|---|---|---|
| `shell_top` | 212 x 225 mm | Cubierta: teclas hundidas y apoyapalmas, con 38 encajes Plum Twist |
| `shell_bottom` | 208 x 222 mm | Casco: mitad de abajo, con USB-C y TRRS atrás y la cuna de la RP2040 |
| `base` | 159 x 208 mm | Marco que queda en la mesa |
| `prop` | 43 x 80 mm | Puntal: pata que fija el ángulo |
| `hinge` | 4 por mitad, 8 en total | Bisagra, la misma pieza para los dos lados |

Edición de 180 mm:

| Archivo | Medidas | Qué es |
|---|---|---|
| `shell_top_keys` | 175 x 175 mm, 99 mm de alto | Cubierta de las teclas, con los 38 encajes |
| `shell_top_palm` | 156 x 156 mm | Apoyapalmas |
| `shell_bottom_keys` | 175 x 159 mm | Casco bajo las teclas, con USB-C, TRRS y la cuna de la RP2040 |
| `shell_bottom_palm` | 175 x 175 mm | Casco bajo la palma |
| `base` | 162 x 175 mm | Marco que queda en la mesa |
| `prop` | 53 x 80 mm | Puntal: pata que fija el ángulo |
| `hinge` | 4 por mitad, 8 en total | Bisagra, la misma pieza para los dos lados |

## IMPRESIÓN

Todas las piezas van como vienen en el archivo.

- Cubiertas: PLA o PETG, 3 paredes, 15 %. Llevan soportes de árbol debajo de las teclas y del borde. Quítalos bien de las
  garras de cada encaje.
- Cascos: PLA o PETG, 3 paredes, 15 %. Los costados se abren hacia afuera: revisa la vista previa. `shell_bottom` va sin
  soportes; `shell_bottom_palm` lleva algunos bajo el escalón de la unión.
- `base`: PETG, 5 paredes, 80 %.
- `prop` y `hinge`: PETG, 6 paredes, 100 %.

Solo en la edición de 180 mm:

- `shell_top_keys` viene inclinada 20° porque plana no cabe. Gasta muchos soportes y tiempo.
- En las piezas más grandes quedan unos 2 mm libres por lado: no cabe un borde de adherencia (brim) ancho.

## TORNILLERÍA (teclado completo)

| | 256 mm | 180 mm |
|---|---|---|
| Tornillos M3 x 8 avellanados | 30 | 46 |
| Insertos de calor M3 de 5 mm | 30 | 46 |
| Tornillos M3 x 25 de cabeza cilíndrica, los pasadores | 8 | 8 |
| Patitas de goma de 10 mm y unos 3 mm de alto | 18 | 18 |
| Amarres plásticos para las RP2040 | 4 | 4 |

En las dos ediciones, 7 de los M3 x 8 de cada mitad unen casco y cubierta, y 8 sujetan las bisagras. La de 180 mm usa 8 más por
mitad para unir las piezas. Las 9 patitas de cada base van en sus 9 huecos redondos. No dejes ninguna por fuera: dos de ellas
sostienen las barras donde se apoya el puntal.

## ORDEN DE ARMADO DE LA EDICIÓN DE 180 MM

1. **Cubierta:** ponla boca abajo, apoya `shell_top_palm` en la lengüeta de `shell_top_keys` y pon 4 M3 x 8 desde abajo.
2. **Casco:** apoya `shell_bottom_palm` en la lengüeta de `shell_bottom_keys` y pon 4 M3 x 8 desde abajo.
3. **Electrónica:** igual que en la edición de 256 mm.
4. **Cierra** con 7 M3 x 8 por mitad. Las dos uniones no coinciden, así que casco y cubierta se sostienen entre sí.
5. **Soporte:** bisagras, puntal y base al final.

## SOPORTE

Posiciones: plegado, 8, 14 y 20 grados. Empieza en 8; 14 es el valor estudiado (mira ergonomics.es.md). Levanta la mitad por el lado del
pulgar, abre el puntal y métela en el par de ranuras del ángulo que quieras.
Los pasadores M3 x 25 se enroscan en el plástico: apriétalos solo hasta que la
bisagra gire sin juego.

## CONEXIÓN Y LUZ

Sigue wiring-diagram.es.pdf. Toda la corriente pasa por un diodo de unos
200 mA de la YD-RP2040. El firmware limita la luz solo; comprueba con un medidor
USB que el teclado entero no pase de 200 mA. Nunca pongas ni saques
el cable TRRS con el USB enchufado. El firmware está en la
carpeta firmware y hay que compilarlo.

## CABLES

El USB-C y el TRRS salen juntos por el borde de atrás, cerca de la esquina
interior; el USB-C es el que queda más cerca de la esquina. Cabeza del USB-C: máximo 13 x 8 mm. Cabeza del TRRS:
máximo 8 mm. La RP2040 va con el USB-C hacia atrás: mete primero el conector en
la abertura y luego baja la placa a su cuna.

## KEYCAPS

Con Programmer Dvorak, las letras de un juego QWERTY no coinciden. En perfil OEM
cada fila tiene otra altura, así que no se pueden reubicar bien. En un perfil
uniforme, como DSA, sí.
72 de 1u y 4 de 2u. Perfiles comprobados en la forma anterior: OEM, DCS, Cherry y DSA. Para que se
iluminen las letras deben ser translúcidas. NO uses 1.25u en la columna exterior:
choca con la cubierta. Los switches de 2u van girados 90 grados: comprueba que
la cruz de esas keycaps entre.

## ANTES DE IMPRIMIR TODO

1. Imprime [`test_one_key.stl`](../3d/test_one_key.stl) y prueba una Plum Twist.
2. Imprime una base, un puntal y 4 bisagras, y prueba que giren y encajen.

## COMPROBADO EN LA COMPUTADORA

En las dos ediciones, salvo donde se indica:

- RP2040: 0,26 mm libres en el punto más justo, la punta del USB. Es poco: prueba que entre antes de atornillar.
- Encajes y PCB hasta el casco: 2,6 mm o más para los cables.
- Tecla a fondo hasta la cubierta: 1,1 a 1,2 mm. Los perfiles OEM, DCS y Cherry no se volvieron a medir con esta forma. Las 76 placas tienen lugar para
   entrar (6,1 mm) y girar.
- Sin choques entre piezas plegado y a 8, 14 y 20 grados. No se comprobó el movimiento entre una posición y otra.
- Base con 10 kg sobre una mitad, a 8, 14 y 20 grados: factores estimados de 2,7 o más en la edición de 256 mm y de 3,3 o más en
  la de 180 mm (se pedía 2). Puntal: 2,1. No incluye golpes, calor ni tornillos.
- Solo en la edición de 180 mm: con 10 kg en la esquina interior de atrás el factor baja a 1,3 y el casco se dobla unos 3,5 mm.
  No te recargues ahí.
- Vuelco: con cerca de 1 kg en el borde exterior, la mitad se puede levantar. No te recargues ahí.
- La malla de la cubierta tiene pliegues diminutos: revísala capa por capa en el laminador.

NO probado con piezas reales. Pide a alguien con experiencia que lo revise.
