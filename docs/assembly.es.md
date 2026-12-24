# TURTLE KEYBOARD: IMPRESIÓN Y ARMADO

Cantidad a imprimir: 1 de cada archivo de 3d/, y 8 de hinge.stl.

## PIEZAS POR MITAD (no uses "reflejar": cada mitad tiene su archivo)

      shell_top     212 x 225 mm   cubierta: teclas hundidas y apoyapalmas; 38 encajes Plum Twist
      shell_bottom  208 x 222 mm   casco: mitad de abajo; USB-C y TRRS atrás, y cuna de la RP2040
      base          159 x 208 mm   marco que queda en la mesa
      prop          43 x 80 mm     puntal: pata que fija el ángulo
      hinge         bisagra: x4 por mitad (8 en total), la misma pieza para los dos lados

## IMPRESIÓN (cama de 256 x 256 mm)

- Todas las piezas van como vienen en el archivo.
- Cubierta: PLA o PETG, 3 paredes, 15 %. Lleva soportes de árbol debajo de las
   teclas y del borde. Quítalos bien de las garras de cada encaje.
- Casco: PLA o PETG, 3 paredes, 15 %, sin soportes. Los costados se abren hacia
   afuera: revisa la vista previa.
- Base: PETG, 5 paredes, 80 %. Puntal y bisagras: PETG, 6 paredes, 100 %.

## TORNILLERÍA (teclado completo)

- 14 M3 x 8 avellanados: casco con cubierta (7 por mitad).
- 16 M3 x 8 avellanados: bisagras al casco (8 por mitad).
- 8 M3 x 25 de cabeza cilíndrica: pasadores de las bisagras.
- 30 insertos de calor M3 de 5 mm.
- 14 patitas de goma de 10 mm y unos 3 mm de alto (7 por base).
- 4 amarres plásticos para las RP2040.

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

1. Imprime test_one_key.stl y prueba una Plum Twist.
2. Imprime una base, un puntal y 4 bisagras, y prueba que giren y encajen.

## COMPROBADO EN LA COMPUTADORA

- RP2040: 0,26 mm libres en el punto más justo, la punta del USB. Es poco: prueba que entre antes de atornillar.
- Encajes y PCB hasta el casco: 2,6 mm o más para los cables.
- Tecla a fondo hasta la cubierta: 1,2 mm. Los perfiles OEM, DCS y Cherry no se volvieron a medir con esta forma. Las 76 placas tienen lugar para
   entrar (6,1 mm) y girar.
- Sin choques entre piezas plegado y a 8, 14 y 20 grados. No se comprobó el movimiento entre una posición y otra.
- Base y puntal con 10 kg apoyados en el apoyapalmas: factores estimados 2,1 a 2,3 y
   2,1 a 8 y 14 grados (se pedía 2). No se calculó a 20 grados. No incluye golpes, calor ni tornillos.
- Vuelco: con cerca de 1 kg en el borde exterior, la mitad se puede levantar. No te recargues ahí.
- La malla de la cubierta tiene pliegues diminutos: revísala capa por capa en el laminador.

NO probado con piezas reales. Pide a alguien con experiencia que lo revise.
