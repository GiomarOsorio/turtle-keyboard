# TURTLE KEYBOARD: IMPRESIÓN Y ARMADO

Cantidad a imprimir: 1 de cada archivo de 3d/, y 8 de bisagra.stl.

## PIEZAS POR MITAD (no uses "reflejar": cada mitad tiene su archivo)

      cubierta   193 x 210 mm   teclas hundidas y apoyapalmas; 38 encajes Plum Twist
      casco      193 x 210 mm   mitad de abajo; USB-C y TRRS atrás, y cuna de la RP2040
      base       150 x 190 mm   marco que queda en la mesa
      puntal     45 x 80 mm     pata que fija el ángulo
      bisagra    x4 por mitad (8 en total), la misma pieza para los dos lados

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

Posiciones: plegado, 10, 16 y 20 grados. Levanta la mitad por el lado del
pulgar, abre el puntal y métela en el par de ranuras del ángulo que quieras.
Los pasadores M3 x 25 se enroscan en el plástico: apriétalos solo hasta que la
bisagra gire sin juego.

## CONEXIÓN Y LUZ

Sigue diagrama-de-conexion.pdf. Toda la corriente pasa por un diodo de unos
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
72 de 1u y 4 de 2u. Perfiles comprobados: OEM, DCS, Cherry y DSA. Para que se
iluminen las letras deben ser translúcidas. NO uses 1.25u en la columna exterior:
choca con la cubierta. Los switches de 2u van girados 90 grados: comprueba que
la cruz de esas keycaps entre.

## ANTES DE IMPRIMIR TODO

1. Imprime la prueba de una tecla y prueba una Plum Twist.
2. Imprime una base, un puntal y 4 bisagras, y prueba que giren y encajen.

## COMPROBADO EN LA COMPUTADORA

- RP2040: 0,5 mm libres hasta el casco, 0,8 mm hasta la cubierta y 2,3 mm bajo
   los encajes. TRRS: 1,3 mm o más por todos lados. Los dos cables (13 x 8 mm y
   8 mm) caben a la vez, con 6 mm entre sus cabezas.
- Tecla a fondo hasta la cubierta: 1,2 mm con DSA. Con OEM, DCS o Cherry de 1u,
   entre 0,4 y 1,3 mm, según cuánto baje cada keycap (modelos genéricos). Las 76 placas tienen lugar para
   entrar (6,1 mm) y girar.
- Sin choques entre piezas plegado y a 10, 16 y 20 grados.
- Base y puntal con 10 kg apoyados en el apoyapalmas: factores estimados 2,7 y
   2,8 (se pedía 2). No incluye golpes, calor, tornillos ni vuelco.

NO probado con piezas reales. Pide a alguien con experiencia que lo revise.
