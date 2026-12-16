var productos = [];

function esc(t) {
	var d = document.createElement("div");
	d.textContent = t;
	return d.innerHTML;
}

function dinero(n) {
	return "$" + Number(n).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function pedirProductos(accion, texto, alTerminar) {
	var sol = new XMLHttpRequest();
	var datos = new FormData();

	datos.append("opcion", "productos");
	datos.append("accion", accion);
	datos.append("q", texto);

	sol.addEventListener("readystatechange", function () {
		if (sol.readyState !== 4) { return; }

		var resp = null;
		try { resp = JSON.parse(sol.responseText); } catch (e) { }

		if (sol.status === 200 && resp && resp.status === "success") {
			alTerminar(resp.data);
		} else if (typeof mostrarAviso === "function") {
			mostrarAviso((resp && resp.message) ? resp.message : "No se pudo consultar el servidor (HTTP " + sol.status + ")", "danger");
		}
	});

	sol.open("POST", "./api/modelo.php");
	sol.send(datos);
}

function badgeStock(p) {
	return (Number(p.stock_actual) > Number(p.stock_minimo))
		? "<span class='badge text-bg-success'>Óptimo</span>"
		: "<span class='badge text-bg-danger'>Crítico</span>";
}

function pintarVenta(lista) {
	var html = "";
	lista.forEach(function (p) {
		html += "<tr><td>" + esc(p.sku) + "</td><td>" + esc(p.nombre) + "</td><td>" + esc(p.categoria) + "</td>" +
			"<td>" + dinero(p.precio_unitario) + "</td><td>" + p.stock_actual + "</td><td>" + badgeStock(p) + "</td>" +
			"<td><button type='button' class='btn btn-sm btn-acento' onclick='agregar(" + p.id + ")'>Agregar</button></td></tr>";
	});
	if (html === "") { html = "<tr><td colspan='7' class='text-secondary'>No se encontraron productos.</td></tr>"; }
	document.getElementById("contTabla").innerHTML = html;
}

function pintarInventario(lista) {
	var html = "";
	lista.forEach(function (p) {
		html += "<tr><td>" + esc(p.sku) + "</td><td>" + esc(p.nombre) + "</td><td>" + esc(p.categoria) + "</td>" +
			"<td>" + dinero(p.precio_unitario) + "</td><td>" + p.stock_actual + "</td><td>" + p.stock_minimo + "</td>" +
			"<td class='text-nowrap'><button type='button' class='btn btn-sm btn-success'>Modificar</button> " +
			"<button type='button' class='btn btn-sm btn-danger'>Eliminar</button></td></tr>";
	});
	document.getElementById("contInventario").innerHTML = html;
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

function cargarTabla() {
	pedirProductos("cargar", "", function (lista) {
		productos = lista;
		pintarVenta(lista);
		pintarInventario(lista);
		pintarResumen(lista);
	});
}

function agregar(id) {
	console.log(id);
}

function buscar(texto) {
	pedirProductos("buscar", texto, pintarVenta);
}