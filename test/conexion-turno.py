"""Prueba de interfaz sin red externa, backend real ni permisos de notificación."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

turno = dict(numero=8, estado="esperando", box=None, llamados=0, llamado_at=None,
             confirmado_at=None, delante=1, vencido=False, sede=dict(nombre="Sala", slug="sala"))
errores = []
confirmaciones = []


def responder(route):
    if route.request.method == "POST":
        confirmaciones.append(route.request.post_data_json)
        turno["confirmado_at"] = "10:01"
        return route.fulfill(json={"ok": True})
    if falla:
        return route.fulfill(status=503, json={"error": "servidor"})
    route.fulfill(json=turno)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 360, "height": 640}, reduced_motion="reduce")
    page.on("pageerror", lambda error: errores.append(str(error)))
    page.route("**/*", lambda r: r.fulfill(body='<div id="app"></div>', content_type="text/html"))
    page.route("**/api/turno/prueba", responder)
    page.goto("http://localhost/")
    page.add_style_tag(content=Path("app/globals.css").read_text())
    page.evaluate("t => window.turnoInicial = t", turno)
    falla = False
    page.add_script_tag(path=sys.argv[1])
    estado = page.locator(".conexion [role=status]")
    expect(estado).to_have_text("Turno actualizado.")
    expect(page.locator(".conexion time")).to_be_visible()
    expect(page.locator("[role=status] time")).to_have_count(0)

    turno.update(estado="llamado", llamados=1, box="Box 1", llamado_at="10:00")
    page.evaluate("window.dispatchEvent(new Event('online'))")
    dialogo = page.get_by_role("alertdialog")
    expect(dialogo.locator("#t-box")).to_have_text("Box 1")
    hora = dialogo.locator("time").get_attribute("datetime")
    falla = True
    page.evaluate("window.dispatchEvent(new Event('offline'))")
    expect(estado).to_contain_text("No podemos actualizar")
    with page.expect_response("**/api/turno/prueba") as error:
        page.evaluate("window.dispatchEvent(new Event('online'))")
    assert error.value.status == 503
    expect(estado).to_contain_text("No podemos actualizar")
    expect(dialogo.locator("time")).to_have_attribute("datetime", hora)
    expect(dialogo.locator("#t-box")).to_have_text("Box 1")
    assert dialogo.evaluate("el => el.scrollWidth <= el.clientWidth")

    turno.update(llamados=2, box="Box 2")
    falla = False
    dialogo.get_by_role("button", name="Reintentar ahora").click()
    expect(dialogo.locator("#t-box")).to_have_text("Box 2")
    expect(estado).to_have_text("Turno actualizado.")
    dialogo.get_by_role("button", name="Voy en camino a Box 2", exact=False).click()
    expect(dialogo).to_have_count(0)
    expect(page.get_by_text("Avisaste que vas a", exact=False)).to_be_visible()
    assert confirmaciones == [{"accion": "confirmar", "intento": 2}]
    assert not errores, errores
    browser.close()
