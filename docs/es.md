# RTL Longueuil

Próximas salidas de autobús en sus paradas del RTL (Réseau de transport de Longueuil, Quebec, Canadá).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **RTL Longueuil** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque: la integración aparece en la lista.

## Configuración

- **Códigos de parada**: hasta 5 códigos separados por comas (por ejemplo `31001, 31002`). El código está impreso en el poste de la parada.
- **Plazo de aviso**: el disparador `departure_soon` se activa cuando un autobús sale dentro de este número de minutos (10 por defecto).

Guarde y use **Comprobar el horario** para ver que cada parada se encuentra. Cada parada aparece después en la pestaña de descubrimiento como un dispositivo.

## Uso

Cada parada es un dispositivo de solo lectura con cuatro valores: minutos hasta el próximo autobús, hora de la próxima salida, próxima línea y lista de las salidas siguientes. Se actualizan cada minuto.

**Importante**: las salidas son las **horas previstas** del horario oficial del RTL (datos abiertos GTFS), no posiciones en directo. Los retrasos y cancelaciones no se tienen en cuenta. El horario se descarga la primera vez, se guarda en los datos de la integración y se busca una versión más reciente cada 12 horas.

## Escenas y paneles

- **Disparador «Autobús saliendo pronto»** (`departure_soon`): se activa una vez por autobús dentro del plazo de aviso. Filtros: parada y línea. Variables: línea, nombre de la parada, destino, minutos restantes, hora de salida.
- **Acción «Obtener las próximas salidas»** (`get_next_departures`): lee el próximo autobús de una parada y devuelve `found`, `line`, `destination`, `minutes`, `time` y `summary` a las acciones siguientes de la escena.
- **Widget «Próximas salidas»**: los próximos autobuses de una parada con los minutos restantes y un botón para actualizar. Elija la parada en los ajustes del widget.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-rtl-longueuil/issues).
