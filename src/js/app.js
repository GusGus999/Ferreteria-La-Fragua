function cargarTabla() {
	var contTabla = document.getElementById("contTabla");

	var sol =  new XMLHttpRequest();
	var datos = new FormData();

	datos.append("opcion", "productos");
	datos.append("accion", "cargar");

	sol.addEventListener("load", function (e) {
		contTabla.innerHTML = e.target.responseText;
	});

	sol.open("POST", "./api/modelo.php");
	sol.send(datos);
}

function agregar(id) {
	console.log(id);
}


function buscar(texto) {
	var contTabla = document.getElementById("contTabla");

	var sol =  new XMLHttpRequest();
	var datos = new FormData();

	datos.append("opcion", "productos");
	datos.append("accion", "buscar");
	datos.append("q", texto);

	sol.addEventListener("load", function (e) {
		contTabla.innerHTML = e.target.responseText;
	});

	sol.open("POST", "./api/modelo.php");
	sol.send(datos);
}

function mostrarAgregar() {
	var cont =  document.getElementById("contenedor");

	var sol = new XMLHttpRequest();
	var datos =  new FormData();

	datos.append("opcion", "productos");
	datos.append("accion", "mostrarAgregar");

	sol.addEventListener("load", function (e) {
		cont.innerHTML = e.target.responseText;
	});

	sol.open("POST", "./api/modelo.php");
	sol.send(datos);
}