"""Private Hobby alerts. Never log the report, SMTP responses or credentials."""
import hashlib
import hmac
import json
import math
import os
import smtplib
import ssl
import sys
from datetime import datetime
from email.message import EmailMessage
from pathlib import Path
from zoneinfo import ZoneInfo

TEAM = "manonluis23-8867s-projects"
METRICS = {
    "fluid_cpu_duration": "CPU activa",
    "fluid_duration": "Memoria",
    "function_invocations": "Invocaciones",
    "edge_requests": "Solicitudes CDN",
    "fast_data_transfer": "Transferencia",
    "fast_origin_transfer": "Transferencia de origen",
}
LEVELS = (50, 70, 85)


def evaluate(report, previous, key):
    if report["context"] != TEAM or report["plan"] != "hobby":
        raise ValueError("Equipo o plan inesperado")
    current, lines, alerts, seen = set(), [], [], set()
    for row in report["allowances"]:
        metric = row["metric"]
        if metric not in METRICS:
            continue
        used, limit = row["used"], row["limit"]
        if (metric in seen or row["period"] != "rolling_30_days"
                or not all(type(v) in (float, int) and math.isfinite(v) for v in (used, limit))
                or used < 0 or limit <= 0):
            raise ValueError("Lectura inválida")
        seen.add(metric)
        crossed = []
        for level in LEVELS:
            if used * 100 >= level * limit:
                tag = hmac.new(key, f"{metric}/{level}".encode(), hashlib.sha256).hexdigest()
                current.add(tag)
                if tag not in previous:
                    crossed.append(f"{level}%")
        line = f"{METRICS[metric]}: {used} / {limit} {row['unit']} ({used * 100 / limit:.3f}%)"
        lines.append(line)
        if crossed:
            alerts.append(line + " — " + ", ".join(crossed))
    if seen != set(METRICS):
        raise ValueError("Faltan métricas")
    return current, lines, alerts


def monitor(report, state, password, send, test=False):
    previous = set(json.loads(state.read_text())) if state.exists() else set()
    key = hashlib.sha256(("usage-v1/" + password).encode()).digest()
    current, lines, alerts = evaluate(report, previous, key)
    if alerts or test:
        now = datetime.now(ZoneInfo("America/Santo_Domingo")).strftime("%d/%m/%Y %H:%M")
        title = "Vercel Hobby | " + ("Alerta de consumo" if alerts else "Prueba de monitoreo")
        body = [f"Últimos 30 días · {now} Santo Domingo", "", *(alerts or lines), "",
                "Revisa el consumo por proyecto y las funciones activas si aumenta la CPU.",
                f"https://vercel.com/{TEAM}/~/usage"]
        send(title, "\n".join(body))
    state.write_text(json.dumps(sorted(current)))


def main():
    address = os.environ["GMAIL_USER"].strip()
    password = "".join(os.environ["GMAIL_APP_PASSWORD"].split())
    if not address or not password:
        raise ValueError("Falta Gmail")

    def send(title, body):
        msg = EmailMessage()
        msg["From"] = msg["To"] = address
        msg["Subject"] = title
        msg.set_content(body)
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=30, context=ssl.create_default_context()) as smtp:
            smtp.login(address, password)
            smtp.send_message(msg)

    root = Path(os.environ["RUNNER_TEMP"])
    monitor(json.loads((root / "usage.json").read_text()), root / "vercel-state.json",
            password, send, os.environ.get("TEST_MAIL") == "true")


if __name__ == "__main__":
    try:
        main()
    except (smtplib.SMTPException, OSError):
        sys.exit("Error de correo o de almacenamiento. Revisa Gmail y el estado del monitor.")
    except Exception:
        sys.exit("No se pudo validar el informe de Vercel o la configuración.")
