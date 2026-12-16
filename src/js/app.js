
var productosCache = {}, carritoItems = [];

function cargarTabla() {
	var c = document.getElementById("contTabla");
	if (!c) return;
	var x = new XMLHttpRequest(), d = new FormData();
	d.append("opcion", "productos"); d.append("accion", "cargar");
	x.onreadystatechange = function () {
		if (x.readyState !== 4) return;
		var r = null; try { r = JSON.parse(x.responseText); } catch (e) {}
		if (x.status === 200 && r && r.status === "success") {
			renderizarFilas(c, r.data);
			pintarResumen(r.data);
		} else mostrarAviso((r && r.message) || "Error al cargar.", "danger");
	};
	x.open("POST", "api/modelo.php"); x.send(d);
}

function buscar() {
	var c = document.getElementById("contTabla");
	var inp = document.getElementById("buscar");
	if (!c || !inp) return;
	var x = new XMLHttpRequest(), d = new FormData();
	d.append("opcion", "productos"); d.append("accion", "buscar"); d.append("q", inp.value.trim());
	x.onreadystatechange = function () {
		if (x.readyState !== 4) return;
		var r = null; try { r = JSON.parse(x.responseText); } catch (e) {}
		if (x.status === 200 && r && r.status === "success") c.innerHTML = r.data;
		else mostrarAviso((r && r.message) || "Error al buscar.", "danger");
	};
	x.open("POST", "api/modelo.php"); x.send(d);
}

function renderizarFilas(cont, items) {
	productosCache = {};
	if (!Array.isArray(items) || !items.length) {
		cont.innerHTML = "<tr><td colspan='7' class='text-secondary'>No hay productos registrados.</td></tr>";
		return;
	}
	cont.innerHTML = items.map(function (p) {
		var id = Number(p.id) || 0, nombre = String(p.nombre ?? "");
		var cat = p.categoria_nombre ?? p.categoria ?? "";
		var precio = Number(p.precio_unitario) || 0;
		var sa = Number(p.stock_actual) || 0, sm = Number(p.stock_minimo) || 0;
		if (id > 0) productosCache[id] = { id: id, sku: String(p.sku ?? ""), nombre: nombre, categoria: String(cat), precio_unitario: precio, stock_actual: sa, stock_minimo: sm };
		return "<tr><td>" + esc(p.sku) + "</td><td>" + esc(nombre) + "</td><td class='d-none d-md-table-cell'>" + esc(cat) + "</td><td>" + dinero(precio) + "</td><td>" + sa + "</td><td>" + badgeStock(p) + "</td><td><button type='button' class='btn btn-sm btn-acento' onclick='agregar(" + id + ")'>Agregar</button></td></tr>";
	}).join("");
}

function agregar(idProducto) {
	var prod = productosCache[Number(idProducto)];
	if (!prod) return;
	var ex = carritoItems.find(function (i) { return i.id === prod.id; });
	if (ex) {
		if (prod.stock_actual > 0 && ex.cantidad >= prod.stock_actual) { mostrarAviso("No hay más stock para " + prod.nombre + ".", "warning"); return; }
		ex.cantidad += 1;
	} else {
		if (prod.stock_actual <= 0) { mostrarAviso("El producto " + prod.nombre + " no tiene stock.", "warning"); return; }
		carritoItems.push({ id: prod.id, nombre: prod.nombre, precio_unitario: prod.precio_unitario, cantidad: 1 });
	}
	renderizarCarrito();
}

function renderizarCarrito() {
	var tb = document.getElementById("carrito"), sp = document.getElementById("total");
	if (!tb) return;
	if (!carritoItems.length) {
		tb.innerHTML = "<tr><td colspan='3' class='text-secondary'>Agrega productos desde la tabla.</td></tr>";
		if (sp) sp.textContent = "$0.00";
		return;
	}
	var total = 0;
	tb.innerHTML = carritoItems.map(function (i) {
		var sub = i.precio_unitario * i.cantidad; total += sub;
		return "<tr><td>" + esc(i.nombre) + "</td><td><button type='button' class='btn btn-sm btn-outline-secondary me-1' onclick='cambiarCantidadCarrito(" + i.id + ",-1)'>-</button><span>" + i.cantidad + "</span><button type='button' class='btn btn-sm btn-outline-secondary ms-1' onclick='cambiarCantidadCarrito(" + i.id + ",1)'>+</button></td><td>" + dinero(sub) + "</td></tr>";
	}).join("");
	if (sp) sp.textContent = dinero(total);
}

function cambiarCantidadCarrito(idProducto, delta) {
	var idx = carritoItems.findIndex(function (i) { return i.id === Number(idProducto); });
	if (idx === -1) return;
	var item = carritoItems[idx], prod = productosCache[item.id], nueva = item.cantidad + delta;
	if (nueva <= 0) carritoItems.splice(idx, 1);
	else if (prod && prod.stock_actual > 0 && nueva > prod.stock_actual) { mostrarAviso("Stock máximo (" + prod.stock_actual + ") para " + item.nombre + ".", "warning"); return; }
	else item.cantidad = nueva;
	renderizarCarrito();
}

function confirmarCarrito() {
	if (!carritoItems.length) { mostrarAviso("El carrito está vacío.", "warning"); return; }
	var obs = document.getElementById("observaciones");
	var x = new XMLHttpRequest(), d = new FormData();
	d.append("opcion", "movimientos"); d.append("accion", "confirmar");
	d.append("observaciones", obs ? obs.value.trim() : "");
	d.append("items", JSON.stringify(carritoItems));
	x.onreadystatechange = function () {
		if (x.readyState !== 4) return;
		var r = null; try { r = JSON.parse(x.responseText); } catch (e) {}
		if (x.status === 200 && r && r.status === "success") {
			mostrarAviso(r.message || "Movimientos registrados.", "success");
			carritoItems = []; if (obs) obs.value = "";
			renderizarCarrito(); cargarTabla();
		} else mostrarAviso((r && r.message) || "Error al confirmar.", "danger");
	};
	x.open("POST", "api/modelo.php"); x.send(d);
}