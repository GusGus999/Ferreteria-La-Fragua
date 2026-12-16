<?php
header('Content-Type: application/json; charset=utf-8');

if (isset($_POST['opcion'])) {
	switch ($_POST['opcion']) {
		case 'productos':
			$accion = $_POST['accion'] ?? '';
			switch ($accion) {
				case 'cargar':
					$con = conectarBD();

					$sql = "SELECT p.id, p.sku, p.nombre, c.nombre AS categoria_nombre, p.precio_unitario, p.stock_actual, p.stock_minimo FROM productos p INNER JOIN categorias c ON p.categoria_id = c.id ORDER BY p.id ASC";

					$consulta = $con->query($sql);

					if (!$consulta) {
						http_response_code(500);
						echo json_encode([
							"status" => "error",
							"message" => "Error al consultar los productos."
						]);
						$con->close();
						exit;
					}

					$productos = [];

					while ($renglon = $consulta->fetch_assoc()) {
						$productos[] = [
							"id" => (int)$renglon['id'],
							"sku" => $renglon['sku'],
							"nombre" => $renglon['nombre'],
							"categoria_nombre" => $renglon['categoria_nombre'],
							"precio_unitario" => (float)$renglon['precio_unitario'],
							"stock_actual" => (int)$renglon['stock_actual'],
							"stock_minimo" => (int)$renglon['stock_minimo']
						];
					}

					$consulta->free();
					$con->close();

					echo json_encode([
						"status" => "success",
						"data" => $productos
					]);
					break;

				case 'buscar':
					$con = conectarBD();
					$tabla = "";

					$termino = isset($_POST['q']) ? $con->real_escape_string(trim($_POST['q'])) : '';

					$sql = "SELECT p.id, p.sku, p.nombre, c.nombre AS categoria_nombre, p.precio_unitario, p.stock_actual, p.stock_minimo FROM productos p INNER JOIN categorias c ON p.categoria_id = c.id";

					if ($termino !== '') {
						$sql .= " WHERE p.sku LIKE '%{$termino}%' OR p.nombre LIKE '%{$termino}%'";
					}

					$sql .= " ORDER BY p.id ASC";
					$consulta = $con->query($sql);

					if (!$consulta) {
						http_response_code(500);
						$con->close();
						echo json_encode([
							"status" => "error",
							"message" => "Error al consultar los productos."
						]);
						exit;
					}

					while ($renglon = $consulta->fetch_array(MYSQLI_ASSOC)) {
						$id = (int)$renglon['id'];
						$sku = (string)$renglon['sku'];
						$nombre = (string)$renglon['nombre'];
						$categoriaNombre = (string)$renglon['categoria_nombre'];
						$precioUnitario = (string)$renglon['precio_unitario'];
						$stockActual = (int)$renglon['stock_actual'];
						$stockMinimo = (int)$renglon['stock_minimo'];
						$estadoStock = ($stockActual > $stockMinimo) ? 'Optimo' : 'Critico';

						$tabla .= "
							<tr>
								<td>{$sku}</td>
								<td>{$nombre}</td>
								<td>{$categoriaNombre}</td>
								<td>{$precioUnitario}</td>
								<td>{$stockActual}</td>
								<td>{$estadoStock}</td>
								<td><input type='button' value='Agregar' onclick='agregar({$id})'></td>
							</tr>
						";
					}

					if ($tabla === "") {
						$tabla = "<tr><td colspan='7'>No se encontraron productos.</td></tr>";
					}

					$consulta->free();
					$con->close();

					echo json_encode([
						"status" => "success",
						"data" => $tabla
					]);
					break;

				case 'agregar':
					$sku = isset($_POST['sku']) ? trim((string)$_POST['sku']) : '';
					$nombre = isset($_POST['nombre']) ? trim((string)$_POST['nombre']) : '';
					$categoriaInput = isset($_POST['categoria']) ? trim((string)$_POST['categoria']) : (isset($_POST['categoria_nombre']) ? trim((string)$_POST['categoria_nombre']) : '');
					$precioUnitario = isset($_POST['precio_unitario']) ? (float)$_POST['precio_unitario'] : 0.0;
					$stockActual = isset($_POST['stock_actual']) ? (int)$_POST['stock_actual'] : 0;
					$stockMinimo = isset($_POST['stock_minimo']) ? (int)$_POST['stock_minimo'] : 0;

					$observaciones = isset($_POST['observaciones']) && trim((string)$_POST['observaciones']) !== '' ? trim((string)$_POST['observaciones']) : 'Alta de producto y entrada inicial de stock';

					if ($sku === '' || $nombre === '' || $categoriaInput === '') {
						http_response_code(400);
						echo json_encode([
							"status" => "error",
							"message" => "SKU, nombre y categoría son obligatorios."
						]);
						break;
					}

					if ($precioUnitario < 0 || $stockActual < 0 || $stockMinimo < 0) {
						http_response_code(400);
						echo json_encode([
							"status" => "error",
							"message" => "El precio y los valores de stock no pueden ser negativos."
						]);
						break;
					}

					$con = conectarBD();
					$con->begin_transaction();

					try {
						$categoriaId = obtenerOcrearCategoriaId($con, $categoriaInput);

						$stmtInsert = $con->prepare(
							"INSERT INTO productos (sku, nombre, categoria_id, precio_unitario, stock_actual, stock_minimo)
							 VALUES (?, ?, ?, ?, ?, ?)"
						);

						if (!$stmtInsert) {
							throw new Exception("Error al preparar el registro del producto.");
						}

						$stmtInsert->bind_param("ssidii", $sku, $nombre, $categoriaId, $precioUnitario, $stockActual, $stockMinimo);

						if (!$stmtInsert->execute()) {
							if ($con->errno === 1062) {
								throw new Exception("Ya existe un producto registrado con el SKU '{$sku}'.");
							}
							throw new Exception("Error al guardar el producto.");
						}

						$nuevoId = (int)$con->insert_id;
						$stmtInsert->close();

						// Registrar movimiento de ENTRADA si el stock inicial es mayor a 0
						if ($stockActual > 0) {
							$stmtMov = $con->prepare(
								"INSERT INTO movimientos_stock (producto_id, tipo_movimiento, cantidad, observaciones)
								 VALUES (?, 'ENTRADA', ?, ?)"
							);

							if (!$stmtMov) {
								throw new Exception("Error al preparar el movimiento de entrada inicial.");
							}

							$stmtMov->bind_param("iis", $nuevoId, $stockActual, $observaciones);

							if (!$stmtMov->execute()) {
								$stmtMov->close();
								throw new Exception("Error al registrar el movimiento de entrada inicial.");
							}

							$stmtMov->close();
						}

						$con->commit();
						$con->close();

						echo json_encode([
							"status" => "success",
							"message" => "Producto agregado y movimiento de entrada registrado correctamente.",
							"data" => [
								"id" => $nuevoId,
								"sku" => $sku,
								"nombre" => $nombre,
								"categoria_id" => $categoriaId,
								"categoria_nombre" => $categoriaInput,
								"precio_unitario" => $precioUnitario,
								"stock_actual" => $stockActual,
								"stock_minimo" => $stockMinimo
							]
						]);
					} catch (Throwable $ex) {
						$con->rollback();
						if (isset($stmtInsert) && $stmtInsert) {
							$stmtInsert->close();
						}
						if (isset($stmtMov) && $stmtMov) {
							$stmtMov->close();
						}
						$con->close();

						http_response_code(400);
						echo json_encode([
							"status" => "error",
							"message" => $ex->getMessage()
						]);
					}
					break;

				case 'modificar':
					$id = isset($_POST['id']) ? (int)$_POST['id'] : 0;
					
					$sku = isset($_POST['sku']) ? trim((string)$_POST['sku']) : '';
					$nombre = isset($_POST['nombre']) ? trim((string)$_POST['nombre']) : '';
					$categoriaInput = isset($_POST['categoria']) ? trim((string)$_POST['categoria']) : (isset($_POST['categoria_nombre']) ? trim((string)$_POST['categoria_nombre']) : '');
					$precioUnitario = isset($_POST['precio_unitario']) ? (float)$_POST['precio_unitario'] : 0.0;
					$stockActual = isset($_POST['stock_actual']) ? (int)$_POST['stock_actual'] : 0;
					$stockMinimo = isset($_POST['stock_minimo']) ? (int)$_POST['stock_minimo'] : 0;

					if ($id <= 0 || $sku === '' || $nombre === '' || $categoriaInput === '') {
						http_response_code(400);
						echo json_encode([
							"status" => "error",
							"message" => "ID válido, SKU, nombre y categoría son obligatorios."
						]);
						break;
					}

					if ($precioUnitario < 0 || $stockActual < 0 || $stockMinimo < 0) {
						http_response_code(400);
						echo json_encode([
							"status" => "error",
							"message" => "El precio y los valores de stock no pueden ser negativos."
						]);
						break;
					}

					$con = conectarBD();
					$con->begin_transaction();

					try {
						$categoriaId = obtenerOcrearCategoriaId($con, $categoriaInput);

						$stmtUpdate = $con->prepare(
							"UPDATE productos
							 SET sku = ?, nombre = ?, categoria_id = ?, precio_unitario = ?, stock_actual = ?, stock_minimo = ?
							 WHERE id = ?"
						);

						if (!$stmtUpdate) {
							throw new Exception("Error al preparar la actualización del producto.");
						}

						$stmtUpdate->bind_param("ssidiii", $sku, $nombre, $categoriaId, $precioUnitario, $stockActual, $stockMinimo, $id);

						if (!$stmtUpdate->execute()) {
							if ($con->errno === 1062) {
								throw new Exception("Ya existe otro producto con el SKU '{$sku}'.");
							}
							throw new Exception("Error al modificar el producto.");
						}

						$stmtUpdate->close();
						$con->commit();
						$con->close();

						echo json_encode([
							"status" => "success",
							"message" => "Producto modificado correctamente.",
							"data" => [
								"id" => $id,
								"sku" => $sku,
								"nombre" => $nombre,
								"categoria_id" => $categoriaId,
								"categoria_nombre" => $categoriaInput,
								"precio_unitario" => $precioUnitario,
								"stock_actual" => $stockActual,
								"stock_minimo" => $stockMinimo
							]
						]);
					} catch (Throwable $ex) {
						$con->rollback();
						if (isset($stmtUpdate) && $stmtUpdate) {
							$stmtUpdate->close();
						}
						$con->close();

						http_response_code(400);
						echo json_encode([
							"status" => "error",
							"message" => $ex->getMessage()
						]);
					}
					break;

				case 'eliminar':
					$id = isset($_POST['id']) ? (int)$_POST['id'] : 0;

					if ($id <= 0) {
						http_response_code(400);
						echo json_encode([
							"status" => "error",
							"message" => "ID de producto no válido."
						]);
						break;
					}

					$con = conectarBD();

					$stmtDelete = $con->prepare("DELETE FROM productos WHERE id = ?");
					if (!$stmtDelete) {
						http_response_code(500);
						$con->close();
						echo json_encode([
							"status" => "error",
							"message" => "Error al preparar la eliminación del producto."
						]);
						break;
					}

					$stmtDelete->bind_param("i", $id);

					if (!$stmtDelete->execute()) {
						$errno = $con->errno;
						$stmtDelete->close();
						$con->close();

						if ($errno === 1451) {
							http_response_code(409);
							echo json_encode([
								"status" => "error",
								"message" => "No se puede eliminar el producto porque tiene movimientos de stock registrados."
							]);
						} else {
							http_response_code(500);
							echo json_encode([
								"status" => "error",
								"message" => "Error al eliminar el producto."
							]);
						}
						break;
					}

					$afectadas = $stmtDelete->affected_rows;
					$stmtDelete->close();
					$con->close();

					if ($afectadas === 0) {
						http_response_code(404);
						echo json_encode([
							"status" => "error",
							"message" => "No se encontró el producto con ID {$id}."
						]);
						break;
					}

					echo json_encode([
						"status" => "success",
						"message" => "Producto eliminado correctamente.",
						"data" => [
							"id" => $id
						]
					]);
					break;

				default:
					http_response_code(400);
					echo json_encode([
						"status" => "error",
						"message" => "Acción de producto no válida."
					]);
					break;
			}
			break;

		case 'movimientos':
			$accion = $_POST['accion'] ?? '';
			if ($accion !== 'confirmar') {
				http_response_code(400);
				echo json_encode([
					"status" => "error",
					"message" => "Acción de movimiento no válida."
				]);
				break;
			}

			$observaciones = isset($_POST['observaciones']) ? trim($_POST['observaciones']) : '';
			$observacionesParam = ($observaciones !== '') ? $observaciones : null;

			$itemsRaw = $_POST['items'] ?? '[]';
			$items = json_decode($itemsRaw, true);

			if (!is_array($items) || count($items) === 0) {
				http_response_code(400);
				echo json_encode([
					"status" => "error",
					"message" => "No hay productos en el carrito para confirmar."
				]);
				break;
			}

			$con = conectarBD();
			$con->begin_transaction();

			try {
				$stmtStock = $con->prepare(
					"UPDATE productos
					 SET stock_actual = stock_actual - ?
					 WHERE id = ? AND stock_actual >= ?"
				);

				$stmtMov = $con->prepare(
					"INSERT INTO movimientos_stock (producto_id, tipo_movimiento, cantidad, observaciones)
					 VALUES (?, 'SALIDA', ?, ?)"
				);

				if (!$stmtStock || !$stmtMov) {
					throw new Exception("Error al preparar las consultas de movimiento.");
				}

				$totalMovimientos = 0;

				foreach ($items as $item) {
					$productoId = isset($item['id']) ? (int)$item['id'] : 0;
					$cantidad = isset($item['cantidad']) ? (int)$item['cantidad'] : 0;

					if ($productoId <= 0 || $cantidad <= 0) {
						throw new Exception("Producto o cantidad inválida en el carrito.");
					}

					$stmtStock->bind_param("iii", $cantidad, $productoId, $cantidad);
					if (!$stmtStock->execute()) {
						throw new Exception("Error al actualizar el stock del producto ID {$productoId}.");
					}

					if ($stmtStock->affected_rows === 0) {
						throw new Exception("Stock insuficiente para el producto ID {$productoId}.");
					}

					$stmtMov->bind_param("iis", $productoId, $cantidad, $observacionesParam);
					if (!$stmtMov->execute()) {
						throw new Exception("Error al registrar el movimiento del producto ID {$productoId}.");
					}

					$totalMovimientos++;
				}

				$con->commit();
				$stmtStock->close();
				$stmtMov->close();
				$con->close();

				echo json_encode([
					"status" => "success",
					"message" => "Se registraron {$totalMovimientos} movimiento(s) de salida correctamente."
				]);
			} catch (Throwable $ex) {
				$con->rollback();
				if (isset($stmtStock) && $stmtStock) { $stmtStock->close(); }
				if (isset($stmtMov) && $stmtMov) { $stmtMov->close(); }
				$con->close();

				http_response_code(400);
				echo json_encode([
					"status" => "error",
					"message" => $ex->getMessage()
				]);
			}
			break;
	}
}

function conectarBD() {
	$con = new mysqli('db', 'root', 'root_fragua', 'la_fragua_db', 3306);

	if ($con->connect_errno) {
		http_response_code(500);
		echo json_encode([
			"status" => "error",
			"message" => "Error de conexión a la base de datos."
		]);
		exit;
	}

	$con->set_charset('utf8mb4');
	return $con;
}

function obtenerOcrearCategoriaId($con, $categoriaNombre) {
	$nombreLimpio = trim((string)$categoriaNombre);
	if ($nombreLimpio === '') {
		throw new Exception("El nombre de la categoría es obligatorio.");
	}

	$stmtBuscar = $con->prepare("SELECT id FROM categorias WHERE LOWER(nombre) = LOWER(?) LIMIT 1");
	if (!$stmtBuscar) {
		throw new Exception("Error al consultar la categoría.");
	}

	$stmtBuscar->bind_param("s", $nombreLimpio);
	$stmtBuscar->execute();
	$resultado = $stmtBuscar->get_result();

	if ($fila = $resultado->fetch_assoc()) {
		$categoriaId = (int)$fila['id'];
		$stmtBuscar->close();
		return $categoriaId;
	}
	$stmtBuscar->close();

	$stmtInsertar = $con->prepare("INSERT INTO categorias (nombre) VALUES (?)");
	if (!$stmtInsertar) {
		throw new Exception("Error al preparar la creación de la categoría.");
	}

	$stmtInsertar->bind_param("s", $nombreLimpio);
	if (!$stmtInsertar->execute()) {
		$stmtInsertar->close();
		throw new Exception("Error al crear la nueva categoría.");
	}

	$nuevoId = (int)$con->insert_id;
	$stmtInsertar->close();
	return $nuevoId;
}

?>