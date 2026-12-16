
function pintarPagina(lista) {
	var html = "";
	lista.forEach(function (p) {
		var categoria = p.categoria_nombre ?? p.categoria ?? "";
		html += "<tr><td>" + esc(p.sku) + "</td><td>" + esc(p.nombre) + "</td>" +
			"<td class='d-none d-md-table-cell'>" + esc(categoria) + "</td>" +
			"<td>" + dinero(p.precio_unitario) + "</td><td>" + p.stock_actual + "</td><td>" + p.stock_minimo + "</td>" +
			"<td class='text-nowrap'><button type='button' class='btn btn-sm btn-success' onclick='abrirModificar(" + p.id + ")'>Modificar</button> " +
			"<button type='button' class='btn btn-sm btn-danger' onclick='eliminarProducto(" + p.id + ")'>Eliminar</button></td></tr>";
	});
	if (html === "") {
		html = "<tr><td colspan='7' class='text-secondary'>No se encontraron productos.</td></tr>";
	}
	document.getElementById("contInventario").innerHTML = html;
}

function buscar() {
	var cont = document.getElementById("contInventario");
	var texto = document.getElementById("buscarInventario").value.trim();
	var x = new XMLHttpRequest(), d = new FormData();
	d.append("opcion", "productos"); d.append("accion", "buscar"); d.append("q", texto);
	x.onreadystatechange = function () {
		if (x.readyState !== 4) return;
		var r = null; try { r = JSON.parse(x.responseText); } catch (e) {}
		if (x.status === 200 && r && r.status === "success") cont.innerHTML = r.data;
		else mostrarAviso((r && r.message) || "Error al buscar.", "danger");
	};
	x.open("POST", "api/modelo.php"); x.send(d);
}

function agregarProducto(event) {
	event.preventDefault();
	var sku = document.getElementById("alta-sku").value.trim();
	var nom = document.getElementById("alta-nombre").value.trim();
	if (sku === "" || nom === "") { mostrarAviso("SKU y nombre son obligatorios.", "warning"); return; }

	var datos = new FormData();
	datos.append("opcion", "productos"); datos.append("accion", "guardar");
	datos.append("sku", sku); datos.append("nombre", nom);
	datos.append("categoria_id", document.getElementById("alta-categoria").value);
	datos.append("precio_unitario", document.getElementById("alta-precio_unitario").value);
	datos.append("stock_actual", document.getElementById("alta-stock_actual").value);
	datos.append("stock_minimo", document.getElementById("alta-stock_minimo").value);

	enviar("api/modelo.php", datos, function (resp) {
		terminarOperacion("modalAlta", "formAlta", resp.message || "Producto agregado.");
	});
}

function abrirModificar(id) {
	var p = null;
	productos.forEach(function (x) { if (Number(x.id) === Number(id)) { p = x; } });
	if (!p) return;

	var categoria = p.categoria_nombre ?? p.categoria ?? "";
	document.getElementById("mod-id").value = p.id;
	document.getElementById("mod-sku").value = p.sku;
	document.getElementById("mod-nombre").value = p.nombre;
	document.getElementById("mod-precio_unitario").value = p.precio_unitario;
	document.getElementById("mod-stock_actual").value = p.stock_actual;
	document.getElementById("mod-stock_minimo").value = p.stock_minimo;

	var sel = document.getElementById("mod-categoria");
	for (var i = 0; i < sel.options.length; i++) {
		if (sel.options[i].text === categoria) { sel.selectedIndex = i; }
	}
	bootstrap.Modal.getOrCreateInstance(document.getElementById("modalModificar")).show();
}

function modificarProducto(event) {
	event.preventDefault();
	var nom = document.getElementById("mod-nombre").value.trim();
	if (nom === "") { mostrarAviso("El nombre es obligatorio.", "warning"); return; }

	var datos = new FormData();
	datos.append("opcion", "productos"); datos.append("accion", "actualizar");
	datos.append("id", document.getElementById("mod-id").value);
	datos.append("nombre", nom);
	datos.append("categoria_id", document.getElementById("mod-categoria").value);
	datos.append("precio_unitario", document.getElementById("mod-precio_unitario").value);
	datos.append("stock_actual", document.getElementById("mod-stock_actual").value);
	datos.append("stock_minimo", document.getElementById("mod-stock_minimo").value);

	enviar("api/modelo.php", datos, function (resp) {
		terminarOperacion("modalModificar", "formModificar", resp.message || "Producto actualizado.");
	});
}

function eliminarProducto(id) {
	if (!confirm("¿Eliminar este producto?")) return;
	var datos = new FormData();
	datos.append("opcion", "productos"); datos.append("accion", "eliminar"); datos.append("id", id);
	enviar("api/modelo.php", datos, function (resp) {
		mostrarAviso(resp.message || "Producto eliminado.", "success");
		cargarTabla();
	});
}

document.addEventListener("DOMContentLoaded", function () {
	var fa = document.getElementById("formAlta");
	var fm = document.getElementById("formModificar");
	if (fa) fa.addEventListener("submit", agregarProducto);
	if (fm) fm.addEventListener("submit", modificarProducto);
});