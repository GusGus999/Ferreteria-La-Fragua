var invProductosCache = {};
var invModalInstancia = null;

var INV_CATEGORIAS_BASE = [
	"Herramienta Eléctrica",
	"Tornillería Especializada",
	"Insumos de Soldadura",
	"Equipo de Protección Personal (EPP)"
];

function invObtenerCuerpoTabla() {
	return document.getElementById("contInventario") || document.getElementById("contTabla");
}

function invAvisar(mensaje, tipo) {
	if (typeof mostrarAviso === "function") {
		mostrarAviso(mensaje, tipo || "info");
	} else {
		console.log("[" + (tipo || "info") + "] " + mensaje);
	}
}

function invEscHtml(valor) {
	return String(valor ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function invEnviarPeticion(datos, alTerminar) {
	var sol = new XMLHttpRequest();

	sol.addEventListener("load", function () {
		if (sol.readyState !== 4) { return; }

		var textoResp = sol.responseText || "";
		var resp = null;

		try {
			resp = JSON.parse(textoResp);
		} catch (err) {
			console.error("Respuesta no JSON:", textoResp);
			invAvisar("La respuesta del servidor no tiene formato JSON válido.", "danger");
			return;
		}

		if (sol.status === 200 && resp && resp.status === "success") {
			if (typeof alTerminar === "function") {
				alTerminar(resp);
			}
			return;
		}

		var msgError = (resp && resp.message)
			? resp.message
			: ("No se pudo completar la operación (HTTP " + sol.status + ")");
		invAvisar(msgError, "danger");
	});

	sol.addEventListener("error", function () {
		invAvisar("Error de red al intentar conectar con el servidor.", "danger");
	});

	sol.open("POST", "./api/modelo.php");
	sol.send(datos);
}

function cargarInventario() {
	var tbody = invObtenerCuerpoTabla();
	if (!tbody) { return; }

	var datos = new FormData();
	datos.append("opcion", "productos");
	datos.append("accion", "cargar");

	invEnviarPeticion(datos, function (resp) {
		invRenderizarTabla(tbody, resp.data, "No hay productos registrados.");
	});
}

function buscarInventario(texto) {
	var tbody = invObtenerCuerpoTabla();
	if (!tbody) { return; }

	var inputBuscar = document.getElementById("buscarInventario");
	var q = (typeof texto === "string")
		? texto.trim()
		: (inputBuscar ? inputBuscar.value.trim() : "");

	var datos = new FormData();
	datos.append("opcion", "productos");
	datos.append("accion", "buscar");
	datos.append("q", q);

	invEnviarPeticion(datos, function (resp) {
		if (Array.isArray(resp.data)) {
			invRenderizarTabla(tbody, resp.data, "No se encontraron productos.");
		} else if (typeof resp.data === "string") {
			tbody.innerHTML = resp.data;
		}
	});
}

function invActualizarResumen(items) {
	var elTotal = document.getElementById("totalProductos");
	var elBajo = document.getElementById("stockBajo");
	var elValor = document.getElementById("valorInventario");

	var lista = Array.isArray(items) ? items : [];
	var alertas = 0;
	var valorTotal = 0;

	lista.forEach(function (p) {
		var precio = Number(p.precio_unitario) || 0;
		var actual = Number(p.stock_actual) || 0;
		var minimo = Number(p.stock_minimo) || 0;

		if (actual <= minimo) {
			alertas++;
		}
		valorTotal += precio * actual;
	});

	if (elTotal) { elTotal.textContent = String(lista.length); }
	if (elBajo) { elBajo.textContent = String(alertas); }
	if (elValor) {
		elValor.textContent = "$" + valorTotal.toLocaleString("es-MX", {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2
		});
	}
}

function invRenderizarTabla(tbody, items, mensajeVacio) {
	invProductosCache = {};
	invActualizarResumen(items);

	if (!Array.isArray(items) || items.length === 0) {
		tbody.innerHTML = "<tr><td colspan='7'>" + invEscHtml(mensajeVacio) + "</td></tr>";
		return;
	}

	var filas = items.map(function (p) {
		var id = Number(p.id) || 0;
		var sku = String(p.sku ?? "");
		var nombre = String(p.nombre ?? "");
		var categoria = String(p.categoria_nombre ?? p.categoria ?? "");
		var precioUnitario = Number(p.precio_unitario) || 0;
		var stockActual = Number(p.stock_actual) || 0;
		var stockMinimo = Number(p.stock_minimo) || 0;
		var estadoStock = stockActual > stockMinimo ? "Optimo" : "Critico";
		var badgeClase = stockActual > stockMinimo ? "bg-success" : "bg-danger";

		if (id > 0) {
			invProductosCache[id] = {
				id: id,
				sku: sku,
				nombre: nombre,
				categoria: categoria,
				precio_unitario: precioUnitario,
				stock_actual: stockActual,
				stock_minimo: stockMinimo
			};
		}

		return (
			"<tr>" +
				"<td>" + invEscHtml(sku) + "</td>" +
				"<td>" + invEscHtml(nombre) + "</td>" +
				"<td class='d-none d-md-table-cell'>" + invEscHtml(categoria) + "</td>" +
				"<td>" + invEscHtml(precioUnitario.toFixed(2)) + "</td>" +
				"<td>" + stockActual + "</td>" +
				"<td><span class='badge " + badgeClase + "'>" + estadoStock + "</span> <small class='text-muted'>(Mín: " + stockMinimo + ")</small></td>" +
				"<td class='text-nowrap'>" +
					"<input type='button' class='btn btn-sm btn-outline-primary me-1' value='Modificar' onclick='abrirVistaModificar(" + id + ")'>" +
					"<input type='button' class='btn btn-sm btn-outline-danger' value='Eliminar' onclick='eliminarProducto(" + id + ")'>" +
				"</td>" +
			"</tr>"
		);
	});

	tbody.innerHTML = filas.join("");
}

function invRenderizarVistaProducto(modo, producto) {
	var contenedor = document.getElementById("vistaInventarioModal");
	if (!contenedor) { return; }

	var esModificar = modo === "modificar";
	var titulo = esModificar ? "Modificar producto" : "Agregar nuevo producto";
	var textoBoton = esModificar ? "Guardar cambios" : "Agregar producto";
	var idForm = esModificar ? "formInvModificar" : "formInvAgregar";

	var prod = producto || {
		id: "",
		sku: "",
		nombre: "",
		categoria: INV_CATEGORIAS_BASE[0],
		precio_unitario: "",
		stock_actual: "",
		stock_minimo: ""
	};

	var opcionesDatalist = INV_CATEGORIAS_BASE.map(function (cat) {
		return "<option value='" + invEscHtml(cat) + "'></option>";
	}).join("");

	contenedor.innerHTML =
		"<div class='modal fade' id='modalInvDinamico' tabindex='-1' aria-hidden='true'>" +
			"<div class='modal-dialog modal-dialog-scrollable'>" +
				"<div class='modal-content'>" +
					"<div class='modal-header barra'>" +
						"<h2 class='modal-title fs-5'>" + invEscHtml(titulo) + "</h2>" +
						"<button type='button' class='btn-close btn-close-white' data-bs-dismiss='modal' aria-label='Cerrar'></button>" +
					"</div>" +
					"<form id='" + idForm + "'>" +
						"<div class='modal-body'>" +
							(esModificar ? "<input type='hidden' name='id' value='" + invEscHtml(prod.id) + "'>" : "") +
							"<label class='form-label' for='inv-campo-sku'>SKU</label>" +
							"<input class='form-control mb-2' type='text' id='inv-campo-sku' name='sku' maxlength='40' value='" + invEscHtml(prod.sku) + "' required>" +

							"<label class='form-label' for='inv-campo-nombre'>Nombre</label>" +
							"<input class='form-control mb-2' type='text' id='inv-campo-nombre' name='nombre' maxlength='160' value='" + invEscHtml(prod.nombre) + "' required>" +

							"<label class='form-label' for='inv-campo-categoria'>Categoría</label>" +
							"<input class='form-control mb-2' type='text' id='inv-campo-categoria' name='categoria' list='invListaCategorias' maxlength='100' value='" + invEscHtml(prod.categoria) + "' placeholder='Escribe o selecciona una categoría' required>" +
							"<datalist id='invListaCategorias'>" + opcionesDatalist + "</datalist>" +

							"<label class='form-label' for='inv-campo-precio'>Precio unitario</label>" +
							"<input class='form-control mb-2' type='number' id='inv-campo-precio' name='precio_unitario' min='0' step='0.01' value='" + invEscHtml(prod.precio_unitario) + "' required>" +

							"<label class='form-label' for='inv-campo-actual'>Stock actual</label>" +
							"<input class='form-control mb-2' type='number' id='inv-campo-actual' name='stock_actual' min='0' value='" + invEscHtml(prod.stock_actual) + "' required>" +

							"<label class='form-label' for='inv-campo-minimo'>Stock mínimo</label>" +
							"<input class='form-control mb-2' type='number' id='inv-campo-minimo' name='stock_minimo' min='0' value='" + invEscHtml(prod.stock_minimo) + "' required>" +

							(!esModificar
								? "<label class='form-label' for='inv-campo-obs'>Observaciones de entrada (opcional)</label>" +
								  "<input class='form-control mb-1' type='text' id='inv-campo-obs' name='observaciones' maxlength='255' placeholder='Ej. Entrada inicial de mercancía'>"
								: "") +
						"</div>" +
						"<div class='modal-footer'>" +
							"<button type='submit' class='btn btn-acento'>" + invEscHtml(textoBoton) + "</button>" +
						"</div>" +
					"</form>" +
				"</div>" +
			"</div>" +
		"</div>";

	var modalEl = document.getElementById("modalInvDinamico");
	if (typeof bootstrap !== "undefined" && bootstrap.Modal && modalEl) {
		invModalInstancia = new bootstrap.Modal(modalEl);
		invModalInstancia.show();
	}

	var formEl = document.getElementById(idForm);
	if (formEl) {
		formEl.addEventListener("submit", function (e) {
			e.preventDefault();
			invGuardarProducto(modo, formEl);
		});
	}
}

function abrirVistaAgregar() {
	invRenderizarVistaProducto("agregar", null);
}

function abrirVistaModificar(idProducto) {
	var prod = invProductosCache[Number(idProducto)];
	if (!prod) {
		invAvisar("No se encontró el producto seleccionado.", "warning");
		return;
	}
	invRenderizarVistaProducto("modificar", prod);
}

function invGuardarProducto(modo, formEl) {
	var datos = new FormData(formEl);
	datos.append("opcion", "productos");
	datos.append("accion", modo === "modificar" ? "modificar" : "agregar");

	invEnviarPeticion(datos, function (resp) {
		if (invModalInstancia) {
			invModalInstancia.hide();
		}
		invAvisar(resp.message || "Operación completada con éxito.", "success");
		cargarInventario();
	});
}

function eliminarProducto(idProducto) {
	var id = Number(idProducto);
	if (!id) { return; }

	var prod = invProductosCache[id];
	var etiqueta = prod ? prod.nombre : ("ID " + id);

	if (!window.confirm("¿Seguro que deseas eliminar el producto \"" + etiqueta + "\"?")) {
		return;
	}

	var datos = new FormData();
	datos.append("opcion", "productos");
	datos.append("accion", "eliminar");
	datos.append("id", String(id));

	invEnviarPeticion(datos, function (resp) {
		invAvisar(resp.message || "Producto eliminado correctamente.", "success");
		cargarInventario();
	});
}

function mostrarAviso(mensaje, tipo) {
	var texto = String(mensaje ?? "");
	var claseTipo = tipo || "info";
	var toastEl = document.getElementById("aviso");
	var textoEl = document.getElementById("avisoTexto");

	if (toastEl && textoEl && typeof bootstrap !== "undefined" && bootstrap.Toast) {
		textoEl.textContent = texto;

		// Limpiar clases de color anteriores de Bootstrap
		toastEl.classList.remove(
			"text-bg-success",
			"text-bg-danger",
			"text-bg-warning",
			"text-bg-info",
			"bg-success",
			"bg-danger",
			"bg-warning",
			"bg-info",
			"text-white"
		);

		if (claseTipo === "success") {
			toastEl.classList.add("text-bg-success");
		} else if (claseTipo === "danger" || claseTipo === "error") {
			toastEl.classList.add("text-bg-danger");
		} else if (claseTipo === "warning") {
			toastEl.classList.add("text-bg-warning");
		} else {
			toastEl.classList.add("text-bg-info");
		}

		var instanciaToast = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 3500 });
		instanciaToast.show();
		return;
	}

	// Respaldo si no existe el Toast de Bootstrap en la página
	console.log("[" + claseTipo + "] " + texto);
	alert(texto);
}