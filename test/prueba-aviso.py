"""Chrome usa el service worker de la app. No se envía nada a un proveedor push."""
import json
import sys
from playwright.sync_api import sync_playwright, expect

origen = "http://127.0.0.1:8765"
pedidos = []
registros = []
pendientes = []


def responder(route):
    datos = route.request.post_data_json
    assert datos["accion"] == "prueba"
    pedidos.append(datos["pruebaId"])
    if len(pedidos) == 3:
        pendientes.append(route)
    else:
        route.fulfill(status=202, json={"aceptada": True, "pruebaId": pedidos[-1]})


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    context = browser.new_context(viewport={"width": 360, "height": 640})
    page = context.new_page()
    page.route("**/t/ficticio", lambda r: r.fulfill(body='<div id="app"></div>', content_type="text/html"))
    page.route("**/api/turno/ficticio", responder)
    page.goto(origen + "/t/ficticio")
    cdp = context.new_cdp_session(page)
    cdp.on("ServiceWorker.workerRegistrationUpdated", lambda e: registros.extend(e["registrations"]))
    cdp.send("ServiceWorker.enable")
    page.evaluate("""async () => {
      await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      PushManager.prototype.getSubscription = async () => ({
        endpoint: 'https://fcm.googleapis.com/ficticio', expirationTime: null
      })
    }""")
    page.clock.install()
    page.add_script_tag(path=sys.argv[1])
    estado = page.get_by_role("status")
    repetir = page.get_by_role("button", name="Volver a probar")
    vi = page.get_by_role("button", name="Sí, vi la prueba")
    page.get_by_role("button", name="Probar notificación").click()
    expect(estado).to_contain_text("No hay permiso")
    assert not pedidos
    context.grant_permissions(["notifications"], origin=origen)
    repetir.click()
    expect(estado).to_contain_text("aceptó el envío")
    expect(vi).to_have_count(0)
    page.clock.fast_forward(31000)
    expect(estado).to_contain_text("No pudimos comprobar")
    expect(repetir).to_be_disabled()
    page.clock.fast_forward(30000)
    repetir.click()
    expect(estado).to_contain_text("aceptó el envío")
    registro = next(r["registrationId"] for r in registros if r["scopeURL"] == origen + "/")

    def entregar(identificador):
        aviso = dict(pruebaId=identificador, titulo="Prueba de Te llaman", cuerpo="Prueba",
                     url="/t/ficticio", etiqueta="prueba-" + identificador)
        cdp.send("ServiceWorker.deliverPushMessage",
                 dict(origin=origen, registrationId=registro, data=json.dumps(aviso)))

    entregar(pedidos[0])
    page.wait_for_function("async () => (await (await navigator.serviceWorker.ready).getNotifications()).length > 0")
    expect(vi).to_have_count(0)
    entregar(pedidos[1])
    expect(estado).to_contain_text("recibió la prueba")
    page.get_by_role("button", name="No la vi").click()
    expect(estado).to_contain_text("pero no la viste")
    page.clock.fast_forward(61000)
    with page.expect_request("**/api/turno/ficticio"):
        repetir.click()
    expect(estado).to_contain_text("Solicitando")
    entregar(pedidos[2])
    expect(vi).to_be_visible()
    vi.click()
    expect(estado).to_contain_text("Confirmaste")
    assert len(pedidos) == 3
    browser.close()
