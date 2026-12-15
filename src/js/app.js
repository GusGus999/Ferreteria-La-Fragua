function cargarTabla() {
	var contTabla = document.getElementById("contTabla");

	var sol =  new XMLHttpRequest();
	var datos = new FormData();

	datos.append("opcion", "productos");
	datos.append("accion", "cargar");

	sol.addEventListener("load", function (e) {
		contTabla.innerHTML = e.target.responseText;
	});

	sol.open("POST", "Practica7.php");
	sol.send(datos);
}


function buscar() {
	var car = document.getElementById("buscar").value;
	var sol = new XMLHttpRequest();
	var datos = new FormData();

	datos.append("name", car);
	//datos.append("limit", 10);

	sol.addEventListener("load", function (e) {
		json = JSON.parse(e.target.responseText);
		//console.log(json);

		json.forEach((dato) => {
			console.log(dato.code + " " + dato.name);
		});
	});

	sol.open("POST", "./api/");
	sol.send(datos)
}