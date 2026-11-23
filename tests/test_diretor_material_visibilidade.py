import json
import time
import os
from playwright.sync_api import sync_playwright

ARTIFACT_DIR = r"C:\Users\kauan.pereira\.gemini\antigravity\brain\f22aadd9-4f99-4be7-b477-82e7a8f04bfb"

MOCK_DIRETOR = {
    "id": "colab-diretor-01",
    "email": "vtorres@interlub.com",
    "nome_completo": "Valter Alves Torres",
    "cargo": "Diretor Geral",
    "area": "Diretoria",
    "status": "Ativo"
}

# Requisição exatamente como a do print do usuário (REQ-2026-0055)
REQ_PRINT_USUARIO = {
    "id": "req-0055",
    "numero_requisicao": "REQ-2026-0055",
    "created_date": "2026-11-23T15:21:00Z",
    "status": "Aguardando Diretor",
    "item": "Material de escritório",
    "material": "Folha de Sulfite",
    "quantidade": 2,
    "unidade_medida": "caixas",
    "urgencia": "Média",
    "data_necessidade": "2026-11-30",
    "centro_custo_codigo": "120102",
    "centro_custo_nome": "Administração Geral - SBC",
    "colaborador_id": "colab-ariana-01",
    "colaborador_nome": "Ariana Mara da Silva",
    "colaborador_area": "Financeiro",
    "justificativa": "Reposição de estoque. 2 cx (10 pacotes cada)",
    "token_aprovacao": "tok-0055",
    "historico": [
        {
            "tipo": "abertura",
            "titulo": "Requisição aberta",
            "autor": "Ariana Mara da Silva",
            "descricao": "Requisição aberta pelo colaborador. Enviada diretamente para autorização da Diretoria.",
            "data_hora": "2026-11-23T15:21:00Z"
        }
    ]
}

def test_visibilidade_material():
    with sync_playwright() as p:
        print("\n========================================================")
        print("  TESTE E2E: VISIBILIDADE DO MATERIAL NA TELA DO DIRETOR")
        print("========================================================\n")
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 960})
        page = context.new_page()

        def route_colaboradores(route):
            accept = route.request.headers.get("accept", "")
            if "application/vnd.pgrst.object+json" in accept:
                route.fulfill(status=200, content_type="application/json", body=json.dumps(MOCK_DIRETOR))
            else:
                route.fulfill(status=200, content_type="application/json", body=json.dumps([MOCK_DIRETOR]))

        def route_requisicoes(route):
            route.fulfill(status=200, content_type="application/json", body=json.dumps([REQ_PRINT_USUARIO]))

        page.route("**/rest/v1/colaboradores*", route_colaboradores)
        page.route("**/rest/v1/requisicao_compras*", route_requisicoes)

        page.add_init_script(f"""
            sessionStorage.setItem('portal_colaborador', JSON.stringify({json.dumps(MOCK_DIRETOR)}));
        """)

        page.goto("http://localhost:5173/portal-requisicoes", wait_until="networkidle")
        time.sleep(1.0)

        # 1. VERIFICAÇÃO NO CARD DE DECISÃO
        print("1. Verificando exibição do material no CartaoDecisao...")
        card = page.locator("article:has-text('REQ-2026-0055')").first
        assert card.is_visible(), "Card REQ-2026-0055 não encontrado!"

        # Confirma que 'Material de escritório' e 'Folha de Sulfite' estão visíveis no card
        assert card.locator("text=Material de escritório").is_visible(), "Título 'Material de escritório' não visível!"
        assert card.locator("text=Material / Produto Especificado").is_visible(), "Rótulo 'Material / Produto Especificado' não visível!"
        assert card.locator("text=Folha de Sulfite").is_visible(), "'Folha de Sulfite' não visível no card!"
        print("   [OK] Folha de Sulfite visível com grande destaque no CartaoDecisao!")

        # Screenshot do Card
        screenshot_card_path = os.path.join(ARTIFACT_DIR, "teste_diretor_material_card.png")
        card.screenshot(path=screenshot_card_path)
        print(f"   [Screenshot Card salvo em: {screenshot_card_path}]")

        # 2. VERIFICAÇÃO NA FICHA COMPLETA (DRAWER / SHEET LATERAL)
        print("\n2. Abrindo Ficha lateral de detalhes...")
        btn_ficha = card.locator("button:has-text('Ver histórico completo')").first
        btn_ficha.click()
        time.sleep(0.5)

        sheet = page.locator("div[role='dialog']").first
        assert sheet.is_visible(), "Ficha lateral não abriu!"
        assert sheet.locator("text=Material Especificado").is_visible(), "Destaque 'Material Especificado' não visível no topo da Ficha!"
        assert sheet.locator("text=Folha de Sulfite").first.is_visible(), "'Folha de Sulfite' não visível no topo da Ficha!"
        assert sheet.locator("text=Material / Item").is_visible(), "Campo 'Material / Item' não visível nas Informações do Pedido!"
        print("   [OK] Folha de Sulfite visível no cabeçalho e na lista de dados da Ficha!")

        # Screenshot da Ficha
        screenshot_ficha_path = os.path.join(ARTIFACT_DIR, "teste_diretor_material_ficha.png")
        sheet.screenshot(path=screenshot_ficha_path)
        print(f"   [Screenshot Ficha salvo em: {screenshot_ficha_path}]")

        # Fecha o Sheet
        btn_close_sheet = sheet.locator("button:has-text('Fechar'), button[aria-label='Close'], button.absolute").first
        btn_close_sheet.click()
        time.sleep(0.3)

        # 3. VERIFICAÇÃO NO MODAL DE APROVAÇÃO
        print("\n3. Verificando Modal de Autorização...")
        btn_aprovar = card.locator("button:has-text('Autorizar cotação')").first
        btn_aprovar.click()
        time.sleep(0.4)

        modal_aprov = page.locator("div[role='dialog']:has-text('Autorizar Cotação')").first
        assert modal_aprov.is_visible(), "Modal de Aprovação não abriu!"
        assert modal_aprov.locator("text=Folha de Sulfite").first.is_visible(), "'Folha de Sulfite' não visível no Modal de Aprovação!"
        print("   [OK] Folha de Sulfite visível no resumo do Modal de Autorização!")

        # Fecha modal de aprovação clicando em Cancelar
        btn_cancelar_aprov = modal_aprov.locator("button:has-text('Cancelar')").first
        btn_cancelar_aprov.click()
        time.sleep(0.3)

        # 4. VERIFICAÇÃO NO MODAL DE RECUSA
        print("\n4. Verificando Modal de Recusa...")
        btn_recusar = card.locator("button:has-text('Recusar')").first
        btn_recusar.click()
        time.sleep(0.4)

        modal_recusa = page.locator("div[role='dialog']:has-text('Recusar Abertura de Cotação')").first
        assert modal_recusa.is_visible(), "Modal de Recusa não abriu!"
        assert modal_recusa.locator("text=Folha de Sulfite").first.is_visible(), "'Folha de Sulfite' não visível no Modal de Recusa!"
        print("   [OK] Folha de Sulfite visível no resumo do Modal de Recusa!")

        # Screenshot do Modal de Recusa
        screenshot_modal_path = os.path.join(ARTIFACT_DIR, "teste_diretor_material_modal_recusa.png")
        modal_recusa.screenshot(path=screenshot_modal_path)
        print(f"   [Screenshot Modal Recusa salvo em: {screenshot_modal_path}]")

        browser.close()
        print("\n========================================================")
        print("  TODOS OS TESTES DE VISIBILIDADE DO MATERIAL PASSARAM!")
        print("========================================================\n")

if __name__ == "__main__":
    test_visibilidade_material()
