/* Utilidades compartidas por index.html e inventario.html */
var productos = [];

function esc(t) {
	var d = document.createElement("div");
	d.textContent = t;
	return d.innerHTML;
}

function dinero(n) {
	return "$" + Number(n).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function mostrarAviso(texto, tipo) {
	var aviso = document.getElementById("aviso");
	aviso.className = "toast align-items-center border-0 text-bg-" + tipo;
	document.getElementById("avisoTexto").textContent = texto;
	bootstrap.Toast.getOrCreateInstance(aviso).show();
}

/* POST con XMLHttpRequest. alExito(resp) si todo sale bien, alFallar(msg) si no. */
function enviar(url, datos, alExito, alFallar) {
	var sol = new XMLHttpRequest();

	sol.addEventListener("readystatechange", function () {
		if (sol.readyState !== 4) { return; }

		var resp = null;
		try { resp = JSON.parse(sol.responseText); } catch (e) { }

		if (sol.status === 200 && resp && resp.status === "success") {
			alExito(resp);
		} else {
			var msg = (resp && resp.message) ? resp.message : "Error del servidor (HTTP " + sol.status + ")";
			if (alFallar) { alFallar(msg); } else { mostrarAviso(msg, "danger"); }
		}
	});

	sol.open("POST", url);
	sol.send(datos);
}

function pedirProductos(accion, texto, alTerminar) {
	var datos = new FormData();
	datos.append("opcion", "productos");
	datos.append("accion", accion);
	datos.append("q", texto);
	enviar("api/modelo.php", datos, function (resp) { alTerminar(resp.data); });
}

function badgeStock(p) {
	return (Number(p.stock_actual) > Number(p.stock_minimo))
		? "<span class='badge text-bg-success'>Óptimo</span>"
		: "<span class='badge text-bg-danger'>Crítico</span>";
}

function pintarResumen(lista) {
	var bajo = 0, valor = 0;
	lista.forEach(function (p) {
		if (Number(p.stock_actual) <= Number(p.stock_minimo)) { bajo++; }
		valor += Number(p.precio_unitario) * Number(p.stock_actual);
	});
	document.getElementById("totalProductos").textContent = lista.length;
	document.getElementById("stockBajo").textContent = bajo;
	document.getElementById("valorInventario").textContent = dinero(valor);
}

/* Cada página define pintarPagina(lista) */
function cargarTabla() {
	pedirProductos("cargar", "", function (lista) {
		productos = lista;
		pintarPagina(lista);
		pintarResumen(lista);
	});
}

function terminarOperacion(idModal, idForm, mensaje) {
	mostrarAviso(mensaje, "success");
	document.getElementById(idForm).reset();
	bootstrap.Modal.getInstance(document.getElementById(idModal)).hide();
	cargarTabla();
}