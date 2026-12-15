<?php

if (isset($_POST['opcion'])) {
	switch ($_POST['opcion']) {
		case 'productos':
			switch ($_POST['accion']) {
				case 'cargar':
					$con = new mysqli('db','root','root_fragua','la_fragua_db','3306');
					$tabla = "";

					if ($con->connect_errno) {
						http_response_code(500);
						exit("Error de conexión a la base de datos.");
					}

					$con->set_charset('utf8mb4');

					$sql = "SELECT p.id, p.sku, p.nombre, c.nombre AS categoria_nombre, p.precio_unitario, p.stock_actual, p.stock_minimo FROM productos p INNER JOIN categorias c ON p.categoria_id = c.id ORDER BY p.id ASC";

					$consulta = $con->query($sql);

					if (!$consulta) {
						http_response_code(500);
						$con->close();
						exit("Error al consultar los productos.");
					}

					while ($renglon = $consulta -> fetch_array(MYSQLI_ASSOC)) {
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

					$consulta->free();
					$con->close();
					echo $tabla;
					break;
				
				case 'buscar':
					$con = new mysqli('db', 'root', 'root_fragua', 'la_fragua_db', 3306);
					$tabla = "";

					if ($con->connect_errno) {
						http_response_code(500);
						exit("Error de conexión a la base de datos.");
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
						exit("Error al buscar productos.");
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
					echo $tabla;
					break;
			}
			break;
		
		case 'categorias':
			// code...
			break;
		case 'movimientos':
			// code...
			break;
	}
}

?>