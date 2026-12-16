// Altas de productos y registro de movimientos (POST con XMLHttpRequest)

function mostrarAviso(texto, tipo) {
	var aviso = document.getElementById("aviso");
	aviso.className = "toast align-items-center border-0 text-bg-" + tipo;
	document.getElementById("avisoTexto").textContent = texto;
	bootstrap.Toast.getOrCreateInstance(aviso).show();
}

// Envía los datos y revisa readyState y status antes de usar la respuesta
function enviar(url, datos, alTerminar) {
	var sol = new XMLHttpRequest();

	sol.addEventListener("readystatechange", function () {
		if (sol.readyState !== 4) { return; }

		var resp = null;
		try { resp = JSON.parse(sol.responseText); } catch (e) { }

		if (sol.status === 200 && resp && resp.status === "success") {
			alTerminar(resp);
		} else {
			var msg = (resp && resp.message) ? resp.message : "Error del servidor (HTTP " + sol.status + ")";
			mostrarAviso(msg, "danger");
		}
	});

	sol.open("POST", url);
	sol.send(datos);
}

function terminarOperacion(idModal, idForm, mensaje) {
	mostrarAviso(mensaje, "success");
	document.getElementById(idForm).reset();
	bootstrap.Modal.getInstance(document.getElementById(idModal)).hide();
	if (typeof cargarTabla === "function") { cargarTabla(); } // refresca la tabla sin recargar la página
}

function agregarProducto(event) {
	event.preventDefault();

	var sku = document.getElementById("alta-sku").value.trim();
	var nom = document.getElementById("alta-nombre").value.trim();
	if (sku === "" || nom === "") {
		mostrarAviso("SKU y nombre son obligatorios.", "warning");
		return;
	}

	var datos = new FormData();
	datos.append("opcion", "productos");
	datos.append("accion", "guardar");
	datos.append("sku", sku);
	datos.append("nombre", nom);
	datos.append("categoria_id", document.getElementById("alta-categoria").value);
	datos.append("precio_unitario", document.getElementById("alta-precio_unitario").value);
	datos.append("stock_actual", document.getElementById("alta-stock_actual").value);
	datos.append("stock_minimo", document.getElementById("alta-stock_minimo").value);

	enviar("api/modelo.php", datos, function (resp) {
		terminarOperacion("modalAlta", "formAlta", resp.message);
	});
}

function registrarMovimiento(event) {
	event.preventDefault();

	var sku = document.getElementById("mov-sku").value.trim();
	var cant = document.getElementById("mov-cantidad").value;
	if (sku === "" || cant === "" || Number(cant) < 1) {
		mostrarAviso("Escribe el SKU y una cantidad mayor a cero.", "warning");
		return;
	}

	var datos = new FormData();
	datos.append("opcion", "movimientos");
	datos.append("accion", "registrar");
	datos.append("sku", sku);
	datos.append("tipo_movimiento", document.getElementById("mov-tipo").value);
	datos.append("cantidad", cant);
	datos.append("observaciones", document.getElementById("mov-observaciones").value.trim());

	enviar("api/modelo.php", datos, function (resp) {
		terminarOperacion("modalMovimiento", "formMovimiento", resp.message);
	});
}

document.getElementById("formAlta").addEventListener("submit", agregarProducto);
document.getElementById("formMovimiento").addEventListener("submit", registrarMovimiento);