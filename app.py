import os
import re
import json
import time
import pandas as pd
from collections import OrderedDict
from dotenv import load_dotenv
from flask import Flask, render_template, request, jsonify, session
from werkzeug.utils import secure_filename
from prometheus_client import Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv('FLASK_SECRET_KEY', 'clave_desarrollo_local_2026')

UPLOAD_FOLDER = os.getenv('UPLOAD_FOLDER', 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

def get_db_connection():
    try:
        import psycopg2
        from psycopg2.extras import RealDictCursor
        
        db_host = os.getenv('DB_HOST', 'localhost' if os.getenv('FLASK_ENV') == 'development' else 'db')
        
        conn = psycopg2.connect(
            host=db_host,
            port=os.getenv('DB_PORT', '5432'),
            dbname=os.getenv('POSTGRES_DB', 'naturgy_db'),
            user=os.getenv('POSTGRES_USER', 'postgres'),
            password=os.getenv('POSTGRES_PASSWORD', 'admin2026'),
            cursor_factory=RealDictCursor,
            connect_timeout=3
        )
        return conn
    except Exception as e:
        print(f"⚠️ Error conectando a PostgreSQL ({os.getenv('DB_HOST', 'localhost')}): {e}")
        return None

USUARIOS_FALLBACK = {
    "kparra": {"password": os.getenv('PASS_KPARRA', 'admin2026'), "rol": "lider", "equipo": "TODOS"},
    "lherrera": {"password": os.getenv('PASS_LHERRERA', 'admin2026'), "rol": "lider", "equipo": "TODOS"},
    "operador_bancau": {"password": "BanCau2026!", "rol": "asesor", "equipo": "NATURGY BAN CAU"},
    "operador_noacau": {"password": "NoaCau2026!", "rol": "asesor", "equipo": "NATURGY NOA CAU"},
    "operador_sanjuan": {"password": "SanJuan2026!", "rol": "asesor", "equipo": "NATURGY ENERGIA SAN JUAN"},
}

def cargar_nomina_env(var_name):
    try:
        raw = os.getenv(var_name, '{}').strip().strip("'\"")
        return json.loads(raw)
    except Exception as e:
        return {}

NOMINA_BAN = cargar_nomina_env('NOMINA_BAN')
NOMINA_SAN_JUAN = cargar_nomina_env('NOMINA_SAN_JUAN')
NOMINA_NOA = cargar_nomina_env('NOMINA_NOA')

@app.route('/get_nomina/<equipo>', methods=['GET'])
def get_nomina(equipo):
    equipo_upper = equipo.upper()
    nomina_lista = []

    conn = get_db_connection()
    if conn:
        try:
            with conn.cursor() as cur:
                if equipo_upper in ["LIDER", "TODOS"]:
                    cur.execute("SELECT legajo, nombre, lider, turno FROM nominas;")
                else:
                    cur.execute("SELECT legajo, nombre, lider, turno FROM nominas WHERE UPPER(equipo) LIKE %s;", (f"%{equipo_upper}%",))
                filas = cur.fetchall()
                for f in filas:
                    nomina_lista.append({
                        "legajo": str(f.get('legajo', '---')),
                        "nombre": f.get('nombre', '---'),
                        "lider": f.get('lider', '---'),
                        "turno": f.get('turno', '---')
                    })
            conn.close()
        except Exception as e:
            print(f"Error consultando nómina: {e}")

    if not nomina_lista:
        dict_env = {**NOMINA_BAN, **NOMINA_SAN_JUAN, **NOMINA_NOA} if equipo_upper in ["LIDER", "TODOS"] else NOMINA_BAN
        for legajo_key, info in dict_env.items():
            if isinstance(info, dict):
                nomina_lista.append({
                    "legajo": str(legajo_key),
                    "nombre": info.get("nombre", "---"),
                    "lider": info.get("lider", "---"),
                    "turno": info.get("turno", "---")
                })

    return jsonify({"success": True, "data": nomina_lista})

@app.route('/api/novedades', methods=['GET', 'POST'])
def gestionar_novedades():
    if request.method == 'POST':
        datos = request.get_json() or {}
        novedades_list = datos.get('novedades', [])

        conn = get_db_connection()
        if conn:
            try:
                with conn.cursor() as cur:
                    cur.execute("""
                        CREATE TABLE IF NOT EXISTS novedades_lider (
                            id SERIAL PRIMARY KEY,
                            fecha VARCHAR(20),
                            jornada VARCHAR(10),
                            lider VARCHAR(100),
                            novedades TEXT,
                            observaciones TEXT
                        );
                    """)
                    cur.execute("DELETE FROM novedades_lider;")
                    for nov in novedades_list:
                        cur.execute("""
                            INSERT INTO novedades_lider (fecha, jornada, lider, novedades, observaciones)
                            VALUES (%s, %s, %s, %s, %s);
                        """, (
                            nov.get('fecha', ''),
                            nov.get('jornada', 'TM'),
                            nov.get('lider', ''),
                            nov.get('novedades', ''),
                            nov.get('observaciones', '')
                        ))
                    conn.commit()
                conn.close()
            except Exception as e:
                print(f"⚠️ Error guardando novedades: {e}")

        session['novedades_db'] = novedades_list
        session.modified = True
        return jsonify({"success": True, "message": "Novedades guardadas correctamente."})

    novedades_res = session.get('novedades_db', [])
    return jsonify({"success": True, "data": novedades_res})

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    usuario_input = data.get('usuario', '').strip().lower()
    password_input = data.get('password', '').strip()
    equipo_solicitado = data.get('equipo', '').strip()

    if usuario_input in USUARIOS_FALLBACK:
        user_info = USUARIOS_FALLBACK[usuario_input]
        if password_input == user_info['password']:
            session['usuario'] = usuario_input
            session['rol'] = user_info['rol']
            session['equipo'] = equipo_solicitado if user_info['rol'] == 'lider' else user_info['equipo']

            return jsonify({
                "success": True,
                "usuario": usuario_input,
                "rol": user_info['rol'],
                "equipo": session['equipo']
            })

    return jsonify({"success": False, "message": "Usuario o contraseña incorrectos"}), 401

@app.route('/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({"success": True})

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    app.run(debug=True, host='0.0.0.0', port=port, use_reloader=False)