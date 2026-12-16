<?php
header('Content-Type: application/json; charset=utf-8');

if (isset($_POST['opcion'])) {
	switch ($_POST['opcion']) {
		case 'productos':
			switch ($_POST['accion']) {
				case 'cargar':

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

				    $sql = "SELECT
				                p.id,
				                p.sku,
				                p.nombre,
				                c.nombre AS categoria_nombre,
				                p.precio_unitario,
				                p.stock_actual,
				                p.stock_minimo
				            FROM productos p
				            INNER JOIN categorias c ON p.categoria_id = c.id
				            ORDER BY p.id ASC";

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
					$con = new mysqli('db', 'root', 'root_fragua', 'la_fragua_db', 3306);
					$tabla = "";

					if ($con->connect_errno) {
					    http_response_code(500);
					    echo json_encode([
					        "status" => "error",
					        "message" => "Error de conexión a la base de datos."
					    ]);

					    exit;
					}

					$con->set_charset('utf8mb4');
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
				}
			break;
		
		case 'categorias':
			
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

			$con = new mysqli('db', 'root', 'root_fragua', 'la_fragua_db', 3306);
			if ($con->connect_errno) {
				http_response_code(500);
				echo json_encode([
					"status" => "error",
					"message" => "Error de conexión a la base de datos."
				]);
				break;
			}

			$con->set_charset('utf8mb4');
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

				$tipoSalida = 'SALIDA';
				$totalMovimientos = 0;

				foreach ($items as $item) {
					$productoId = isset($item['id']) ? (int)$item['id'] : 0;
					$cantidad = isset($item['cantidad']) ? (int)$item['cantidad'] : 0;

					if ($productoId <= 0 || $cantidad <= 0) {
						throw new Exception("Producto o cantidad inválida en el carrito.");
					}

					// Descontar stock solo si hay existencia suficiente
					$stmtStock->bind_param("iii", $cantidad, $productoId, $cantidad);
					if (!$stmtStock->execute()) {
						throw new Exception("Error al actualizar el stock del producto ID {$productoId}.");
					}

					if ($stmtStock->affected_rows === 0) {
						throw new Exception("Stock insuficiente para el producto ID {$productoId}.");
					}

					// Crear un movimiento de stock por cada producto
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

?>