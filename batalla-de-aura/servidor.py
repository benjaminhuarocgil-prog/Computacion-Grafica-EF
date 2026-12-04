"""Servidor local para probar el juego SIN caché (los cambios en .js se ven al recargar).
Uso, desde esta carpeta:   python servidor.py      → abrir http://localhost:8000
(python -m http.server también sirve, pero el navegador puede quedarse con .js viejos)"""
import http.server, os, sys

class SinCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

os.chdir(os.path.dirname(os.path.abspath(__file__)))
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
print(f'El Verdadero GOTY en http://localhost:{port}  (Ctrl+C para cerrar)')
http.server.ThreadingHTTPServer(('', port), SinCache).serve_forever()
