# 182 · Portada: Mezclas también diseña asfalto
Agente: antigravity
Archivos: web/inicio/
Rama: antigravity/182-portada-asfalto
Pruebas: `cd web && node validar_portada.js`

FRAVA Mezclas ya diseña mezclas asfálticas en caliente por el método Marshall y la portada solo habla de hormigón.

1. En la tarjeta de FRAVA Mezclas, el texto pasa a ser exactamente:
   «Hormigones H-10 a H-35 por ACI 211.1 y norma boliviana, y mezclas asfálticas por el método Marshall»
2. En `<meta name="description">`, cambia «mezclas de hormigón» por «mezclas de hormigón y asfalto».
3. Si otro texto de la portada presenta a Mezclas solo como hormigón, ajústalo igual.
4. Revisa la tarjeta a 360 px y en escritorio, en claro y oscuro: el texto no se corta ni descuadra la fila.

Fuera de alcance: `apps/`, los validadores, los enlaces y el diseño de la portada.
