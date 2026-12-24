// Límite local por dirección. En varias instancias se necesita un almacén compartido.
function limitarPeticiones({ maximo, ventanaMs, capacidad = 10000, ahora = Date.now }) {
  const ventanas = new Map();
  return (req, res, next) => {
    const clave = req.ip || req.socket?.remoteAddress || 'desconocida';
    const instante = ahora();
    let entrada = ventanas.get(clave);
    if (!entrada || entrada.hasta <= instante) {
      if (!entrada && ventanas.size >= capacidad) {
        for (const [ip, valor] of ventanas) if (valor.hasta <= instante) ventanas.delete(ip);
        // Si se llena, rechazar nuevas claves evita desalojar límites activos.
        if (ventanas.size >= capacidad) return res.status(429).json({ exito: false, mensaje: 'Demasiadas peticiones.' });
      }
      entrada = { cantidad: 0, hasta: instante + ventanaMs };
      ventanas.set(clave, entrada);
    }
    if (++entrada.cantidad > maximo) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((entrada.hasta - instante) / 1000))));
      return res.status(429).json({ exito: false, mensaje: 'Demasiadas peticiones. Inténtalo más tarde.' });
    }
    next();
  };
}

module.exports = { limitarPeticiones };
