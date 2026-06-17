import sys
import os
sys.stdout.reconfigure(encoding='utf-8')

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from api.api_client import APIClient
from data import storage
from data.processor import resumen
from models.entidades import RegistroPaciente

BASE_DIR   = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")

app = Flask(__name__, static_folder=STATIC_DIR, static_url_path="/static")
CORS(app)

_cliente = APIClient()

@app.route("/")
def index():
    return send_from_directory(STATIC_DIR, "index.html")

@app.route("/api/consultar", methods=["POST"])
def consultar_api():
    body  = request.get_json(silent=True) or {}
    limit = int(body.get("limit", 100))
    registros = _cliente.obtener_registros(limit=limit)
    if not registros:
        return jsonify({"ok": False, "mensaje": "Sin datos. Verifica tu conexión a internet.", "total": 0}), 502
    guardados = storage.guardar(registros)
    return jsonify({"ok": True, "total": guardados, "mensaje": f"{guardados} registros guardados localmente."})

@app.route("/api/registros", methods=["GET"])
def get_registros():
    registros = storage.leer_todos()
    return jsonify([_a_dict(r) for r in registros])

@app.route("/api/registros/<int:id_r>", methods=["GET"])
def get_registro(id_r):
    r = storage.buscar_por_id(id_r)
    if not r:
        return jsonify({"error": f"No existe el registro #{id_r}"}), 404
    return jsonify(_a_dict(r))

@app.route("/api/registros", methods=["POST"])
def crear_registro():
    datos = request.get_json(silent=True)
    if not datos:
        return jsonify({"error": "Body JSON requerido"}), 400
    if not datos.get("edad") or not datos.get("nombre_diag"):
        return jsonify({"error": "Los campos 'edad' y 'nombre_diag' son obligatorios"}), 400
    nuevo = storage.agregar(datos)
    return jsonify(_a_dict(nuevo)), 201

@app.route("/api/registros/<int:id_r>", methods=["PATCH"])
def actualizar_registro(id_r):
    datos  = request.get_json(silent=True) or {}
    campo  = datos.get("campo", "").strip().lower()
    valor  = datos.get("valor", "")
    if not campo:
        return jsonify({"error": "Falta el campo 'campo'"}), 400
    if campo not in storage.CAMPOS_EDITABLES:
        return jsonify({"error": f"'{campo}' no es un campo editable"}), 400
    ok = storage.actualizar(id_r, campo, valor)
    if not ok:
        return jsonify({"error": f"No existe el registro #{id_r}"}), 404
    return jsonify(_a_dict(storage.buscar_por_id(id_r)))

@app.route("/api/registros/<int:id_r>", methods=["DELETE"])
def eliminar_registro(id_r):
    ok = storage.eliminar(id_r)
    if not ok:
        return jsonify({"error": f"No existe el registro #{id_r}"}), 404
    return jsonify({"ok": True, "mensaje": f"Registro #{id_r} eliminado."})

@app.route("/api/resumen", methods=["GET"])
def get_resumen():
    registros = storage.leer_todos()
    if not registros:
        return jsonify({"error": "No hay datos locales. Consulta la API primero."}), 404
    return jsonify(resumen(registros))

# --- Endpoint de diagnóstico: ver valores reales de los primeros 3 registros ---
@app.route("/api/debug", methods=["GET"])
def debug():
    registros = storage.leer_todos()
    if not registros:
        return jsonify({"error": "No hay datos"})
    muestra = []
    for r in registros[:3]:
        muestra.append({
            "id":            r.id_registro,
            "cardiovascular": r.estado_clinico.cardiovascular,
            "pulmonar":       r.estado_clinico.pulmonar,
            "neurologico":    r.estado_clinico.neurologico,
            "mental":         r.estado_clinico.mental,
            "osteomuscular":  r.estado_clinico.osteomuscular,
            "resultado_imc":  r.medicion.resultado_imc,
            "escala_disnea":  r.evaluacion_pulmonar.escala_disnea,
            "plan_beneficios": r.paciente.plan_beneficios,
        })
    return jsonify(muestra)

def _a_dict(r: RegistroPaciente) -> dict:
    return {
        "id_registro":     r.id_registro,
        "edad":            r.paciente.edad,
        "peso":            r.paciente.peso,
        "talla":           r.paciente.talla,
        "plan_beneficios": r.paciente.plan_beneficios,
        "sede":            r.paciente.sede,
        "nombre_diag":     r.diagnostico.nombre_diagnostico,
        "codigo_cie10":    r.diagnostico.codigo_cie10,
        "cardiovascular":  r.estado_clinico.cardiovascular,
        "pulmonar":        r.estado_clinico.pulmonar,
        "neurologico":     r.estado_clinico.neurologico,
        "mental":          r.estado_clinico.mental,
        "osteomuscular":   r.estado_clinico.osteomuscular,
        "imc":             r.medicion.imc_valor,
        "resultado_imc":   r.medicion.resultado_imc,
        "escala_disnea":   r.evaluacion_pulmonar.escala_disnea,
        "bodex":           r.evaluacion_pulmonar.bodex,
        "riesgo":          r.calcularPuntajeRiesgo(),
        "adulto_mayor":    r.paciente.esAdultoMayor(),
        "tiene_obesidad":  r.medicion.tieneObesidad(),
        "sistemas_anorm":  r.estado_clinico.contarSistemasAnormales(),
    }

if __name__ == "__main__":
    print()
    print("=" * 52)
    print("  KRONOS — Servidor Web  |  Subred Norte E.S.E.")
    print("  Abre tu navegador en:  http://localhost:5000")
    print("  Diagnóstico:           http://localhost:5000/api/debug")
    print("=" * 52)
    print()
    app.run(debug=False, port=5000)

# --- Endpoint extra: ver valores únicos de campos clave ---
@app.route("/api/valores", methods=["GET"])
def valores_unicos():
    registros = storage.leer_todos()
    if not registros:
        return jsonify({"error": "No hay datos"})
    planes     = sorted(set(r.paciente.plan_beneficios for r in registros if r.paciente.plan_beneficios))
    cardios    = sorted(set(r.estado_clinico.cardiovascular for r in registros if r.estado_clinico.cardiovascular))
    disneas    = sorted(set(r.evaluacion_pulmonar.escala_disnea for r in registros if r.evaluacion_pulmonar.escala_disnea))
    imcs       = sorted(set(r.medicion.resultado_imc for r in registros if r.medicion.resultado_imc))
    con_anormal = sum(1 for r in registros if r.estado_clinico.contarSistemasAnormales() > 0)
    return jsonify({
        "total": len(registros),
        "con_algun_sistema_anormal": con_anormal,
        "plan_beneficios_valores": planes,
        "cardiovascular_valores": cardios,
        "escala_disnea_valores": disneas,
        "resultado_imc_valores": imcs,
    })
