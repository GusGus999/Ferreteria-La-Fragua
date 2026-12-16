<?php

if (isset($_POST['opcion'])) {
	switch ($_POST['opcion']) {
		case 'productos':
			switch ($_POST['accion']) {
				case 'cargar':
				case 'buscar':
					header('Content-Type: application/json; charset=utf-8');

					// 'cargar' no manda texto: el LIKE '%%' trae todos los productos
					$q = trim($_POST['q'] ?? '');
					$like = "%{$q}%";

					$con = new mysqli('db', 'root', 'root_fragua', 'la_fragua_db', 3306);
					if ($con->connect_errno) {
						http_response_code(500);
						exit(json_encode(['status' => 'error', 'message' => 'Error de conexión a la base de datos.'], JSON_UNESCAPED_UNICODE));
					}
					$con->set_charset('utf8mb4');

					try {
						$st = $con->prepare("SELECT p.id, p.sku, p.nombre, c.nombre AS categoria, p.precio_unitario, p.stock_actual, p.stock_minimo FROM productos p INNER JOIN categorias c ON p.categoria_id = c.id WHERE p.sku LIKE ? OR p.nombre LIKE ? ORDER BY p.id ASC");
						$st->bind_param('ss', $like, $like);
						$st->execute();
						$datos = $st->get_result()->fetch_all(MYSQLI_ASSOC);
						echo json_encode(['status' => 'success', 'data' => $datos], JSON_UNESCAPED_UNICODE);
					} catch (mysqli_sql_exception $e) {
						http_response_code(500);
						echo json_encode(['status' => 'error', 'message' => 'Error al consultar los productos.'], JSON_UNESCAPED_UNICODE);
					}
					$con->close();
					break;

				case 'guardar':
					header('Content-Type: application/json; charset=utf-8');

					$sku = trim($_POST['sku'] ?? '');
					$nombre = trim($_POST['nombre'] ?? '');
					$cat = filter_var($_POST['categoria_id'] ?? '', FILTER_VALIDATE_INT);
					$precio = filter_var($_POST['precio_unitario'] ?? '', FILTER_VALIDATE_FLOAT);
					$stock = filter_var($_POST['stock_actual'] ?? '', FILTER_VALIDATE_INT);
					$minimo = filter_var($_POST['stock_minimo'] ?? '', FILTER_VALIDATE_INT);

					if ($sku === '' || $nombre === '' || $cat === false || $precio === false || $stock === false || $minimo === false || $precio < 0 || $stock < 0 || $minimo < 0) {
						http_response_code(400);
						exit(json_encode(['status' => 'error', 'message' => 'Datos incompletos o inválidos.'], JSON_UNESCAPED_UNICODE));
					}

					$con = new mysqli('db', 'root', 'root_fragua', 'la_fragua_db', 3306);
					if ($con->connect_errno) {
						http_response_code(500);
						exit(json_encode(['status' => 'error', 'message' => 'Error de conexión a la base de datos.'], JSON_UNESCAPED_UNICODE));
					}
					$con->set_charset('utf8mb4');

					try {
						$st = $con->prepare("INSERT INTO productos (sku, nombre, categoria_id, precio_unitario, stock_actual, stock_minimo) VALUES (?, ?, ?, ?, ?, ?)");
						$st->bind_param('ssidii', $sku, $nombre, $cat, $precio, $stock, $minimo);
						$st->execute();
						echo json_encode(['status' => 'success', 'message' => "Producto {$sku} agregado correctamente."], JSON_UNESCAPED_UNICODE);
					} catch (mysqli_sql_exception $e) {
						http_response_code($e->getCode() === 1062 ? 409 : 500);
						$msg = ($e->getCode() === 1062) ? "El SKU {$sku} ya existe." : 'No se pudo guardar el producto.';
						echo json_encode(['status' => 'error', 'message' => $msg], JSON_UNESCAPED_UNICODE);
					}
					$con->close();
					break;
			}
			break;
		
		case 'categorias':
			// code...
			break;
		case 'movimientos':
			switch ($_POST['accion']) {
				case 'registrar':
					header('Content-Type: application/json; charset=utf-8');

					$sku = trim($_POST['sku'] ?? '');
					$tipo = $_POST['tipo_movimiento'] ?? '';
					$cant = filter_var($_POST['cantidad'] ?? '', FILTER_VALIDATE_INT);
					$obs = trim($_POST['observaciones'] ?? '');

					if ($sku === '' || !in_array($tipo, ['ENTRADA', 'SALIDA'], true) || $cant === false || $cant < 1) {
						http_response_code(400);
						exit(json_encode(['status' => 'error', 'message' => 'Datos incompletos o inválidos.'], JSON_UNESCAPED_UNICODE));
					}

					$con = new mysqli('db', 'root', 'root_fragua', 'la_fragua_db', 3306);
					if ($con->connect_errno) {
						http_response_code(500);
						exit(json_encode(['status' => 'error', 'message' => 'Error de conexión a la base de datos.'], JSON_UNESCAPED_UNICODE));
					}
					$con->set_charset('utf8mb4');

					try {
						$con->begin_transaction();

						$st = $con->prepare("SELECT id, stock_actual FROM productos WHERE sku = ? FOR UPDATE");
						$st->bind_param('s', $sku);
						$st->execute();
						$p = $st->get_result()->fetch_assoc();

						if (!$p) {
							$con->rollback();
							http_response_code(404);
							exit(json_encode(['status' => 'error', 'message' => "No existe ningún producto con el SKU {$sku}."], JSON_UNESCAPED_UNICODE));
						}

						// Regla de negocio: no se puede despachar más de lo que hay
						if ($tipo === 'SALIDA' && $cant > (int)$p['stock_actual']) {
							$con->rollback();
							http_response_code(400);
							exit(json_encode(['status' => 'error', 'message' => "Stock insuficiente: hay {$p['stock_actual']} pieza(s) de {$sku} y se piden {$cant}."], JSON_UNESCAPED_UNICODE));
						}

						$nuevo = ($tipo === 'ENTRADA') ? (int)$p['stock_actual'] + $cant : (int)$p['stock_actual'] - $cant;
						$obsDb = ($obs !== '') ? $obs : null;

						$ins = $con->prepare("INSERT INTO movimientos_stock (producto_id, tipo_movimiento, cantidad, observaciones) VALUES (?, ?, ?, ?)");
						$ins->bind_param('isis', $p['id'], $tipo, $cant, $obsDb);
						$ins->execute();

						$upd = $con->prepare("UPDATE productos SET stock_actual = ? WHERE id = ?");
						$upd->bind_param('ii', $nuevo, $p['id']);
						$upd->execute();

						$con->commit();
						echo json_encode(['status' => 'success', 'message' => "Movimiento registrado. Stock actual de {$sku}: {$nuevo}."], JSON_UNESCAPED_UNICODE);
					} catch (Throwable $e) {
						$con->rollback();
						http_response_code(500);
						echo json_encode(['status' => 'error', 'message' => 'No se pudo registrar el movimiento.'], JSON_UNESCAPED_UNICODE);
					}
					$con->close();
					break;
			}
			break;
	}
}

?>