import os
import sys
import json
import time
import subprocess
from playwright.sync_api import sync_playwright

try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass

ARTIFACT_DIR = r"C:\Users\kauan.pereira\.gemini\antigravity\brain\f22aadd9-4f99-4be7-b477-82e7a8f04bfb"
REPO_DIR = r"c:\techcontrol\Techcontrolv1-main"

MOCK_ADMIN = {
    "id": "admin-01",
    "email": "ti.admin@interlub.com",
    "role": "admin",
    "name": "Administrador TI"
}

# Gera 1050 chamados para validar paginacao > 1000 registros do Supabase
MOCK_CHAMADOS = [
    {
        "id": f"ch-{i:04d}",
        "created_date": "2026-12-10T23:30:00-03:00" if i == 1 else "2026-12-01T10:00:00-03:00",
        "numero_chamado": f"CH-2026-{i:04d}",
        "tipo_solicitacao": "Equipamento",
        "titulo_chamado": f"Chamado teste {i}",
        "solicitante_nome": "Maria Silva",
        "solicitante_email": "maria@interlub.com",
        "solicitante_area": "Financeiro",
        "urgencia": "Alta",
        "status": "Resolvido",
        "tempo_resolucao_minutos": 90,
        "tempo_util_minutos": 45,
        "anexos": [{"nome": "foto.png"}],
        "historico": [{"data_hora": "2026-12-10T23:30:00-03:00", "usuario": "TI", "acao": "Abertura", "descricao": "Teste"}] if i <= 2 else []
    }
    for i in range(1, 1051)
]

MOCK_TABLES = {
    "chamados": MOCK_CHAMADOS,
    "chamados_chat": [
        {"id": "chat-1", "chamado_id": "ch-0001", "tipo_remetente": "admin", "remetente_nome": "TI", "mensagem": "Verificando", "data_hora": "2026-12-10T14:00:00-03:00"}
    ],
    "chamados_facilities": [
        {
            "id": "fac-1",
            "numero_solicitacao": "FAC-2026-0001",
            "solicitante_nome": "João",
            "local_ocorrencia": "Recepção",
            "tipo_servico": "Elétrica",
            "descricao": "Lâmpada queimada",
            "status": "Concluído",
            "avaliacao_nota_geral": 5.0,
            "created_date": "2026-12-05T09:00:00-03:00",
            "anexos": [],
            "historico": [{"data_hora": "2026-12-05T09:00:00-03:00", "usuario": "João", "tipo": "abertura", "descricao": "Aberta"}]
        }
    ],
    "empresas_terceiras": [{"id": "emp-1", "nome": "Manutenção Express", "categoria": "Elétrica", "ativo": True}],
    "requisicao_compras": [
        {
            "id": "req-1",
            "numero_requisicao": "REQ-2026-0055",
            "item": "Folha Sulfite A4",
            "material": "Chamex 75g",
            "quantidade": 2,
            "valor_maximo": 400.0,
            "cotacao_valor": 350.0,
            "status": "Aprovada",
            "etapa_compra": "Aguardando entrega",
            "sap_pedido_numero": "4500012345",
            "token_aprovacao": "SEGREDO-TOKEN-123",
            "created_date": "2026-11-23T15:21:00-03:00",
            "anexos": [],
            "cotacao_anexos": [{"nome": "orcamento.pdf"}],
            "historico": [
                {"tipo": "abertura", "titulo": "Aberta", "usuario": "Ariana", "data_hora": "2026-11-23T15:21:00-03:00", "descricao": "Solicitada"},
                {"tipo": "pedido_sap_lancado", "titulo": "SAP Lançado", "usuario": "Comprador", "data_hora": "2026-11-24T10:00:00-03:00", "descricao": "Pedido 4500012345"}
            ]
        }
    ],
    "centros_custo": [{"id": "cc-1", "codigo": "120102", "nome": "Administração Geral", "ativo": True}],
    "colaboradores": [
        {
            "id": "colab-1",
            "nome_completo": "Ariana Mara da Silva",
            "email": "ariana@interlub.com",
            "area": "Financeiro",
            "tipo_funcionario": "Interno",
            "status": "Ativo",
            "data_admissao": "2022-03-15",
            "senha_portal": "SENHA_SECRETA_PORTAL",
            "senha_microsoft": "SENHA_MS_SECRETA",
            "senha_login_maquina": "SENHA_WIN_SECRETA",
            "senhas_sistemas": [{"sistema": "SAP", "senha": "123"}],
            "filhos": [{"filho_nome": "Lucas"}],
            "permissoes_comunicados": ["aniversario_colaborador"]
        }
    ],
    "profiles": [{"id": "admin-01", "email": "ti.admin@interlub.com", "full_name": "Administrador TI", "role": "admin"}],
    "ramais": [{"id": "ram-1", "ramal": "101", "usuario_atual": "Ariana", "area": "Financeiro", "status": "Em uso"}],
    "visao_patrimonio_consolidado": [{"id": "pc-1", "tipo_equipamento": "PC Interno", "marca": "Dell", "modelo": "Optiplex", "valor": 4500.0}],
    "vw_conformidade_equipamentos": [{"id": "pc-1", "origem_tabela": "pcs_internos", "etiqueta_interna": "TI-001", "antivirus": "Sim"}],
    "pcs_internos": [{"id": "pc-1", "tipo": "Desktop", "marca": "Dell", "modelo": "Optiplex", "etiqueta_interna": "TI-001", "usuario_atual": "Ariana", "valor": 4500.0, "status": "Em uso", "historico_formatacoes": [{"data": "2026-01-10"}], "usuarios_anteriores": []}],
    "notebooks_externos": [],
    "tablets": [],
    "smartphones": [],
    "cameras": [],
    "coletores": [],
    "canetas_vibracao": [],
    "estacoes_trabalho": [{"id": "est-1", "codigo": "FIN-01", "andar": "1º Andar", "sala": "Financeiro"}],
    "avaliacoes": [{"id": "av-1", "equipamento_id": "pc-1", "equipamento_tipo": "Desktop", "pontuacao_total": 85, "classificacao": "Manter", "problemas": ["Lentidão leve"], "data_avaliacao": "2026-11-10T11:00:00-03:00"}],
    "tarefas_manutencao_equipamento": [{"id": "tar-1", "equipamento_id": "pc-1", "equipamento_tipo": "Desktop", "descricao": "Limpeza", "status": "Pendente"}],
    "reservas": [{"id": "res-1", "equipamento_tipo": "Notebook", "solicitante_nome": "Carlos", "data_inicio": "2026-12-08", "status": "Confirmada"}],
    "reservas_sala": [{"id": "rs-1", "sala_id": "sala-1", "solicitante_nome": "Maria", "data": "2026-12-12", "hora_inicio": "09:00", "hora_fim": "11:00", "num_participantes": 8, "precisa_coffee_break": True, "status": "Confirmada"}],
    "salas": [{"id": "sala-1", "nome": "Sala de Treinamento", "capacidade": 25, "ativo": True}],
    "projetos_internos": [{"id": "proj-1", "codigo_projeto": "PRJ-01", "titulo": "Upgrade Rede", "custo_estimado": 15000.0, "custo_real": 14200.0, "participantes_ids": ["colab-1"], "marcos": [{"nome": "Fase 1"}], "documentos_projeto": []}],
    "projetos_chat": [{"id": "pchat-1", "projeto_id": "proj-1", "remetente_nome": "TI", "remetente_email": "ti@interlub.com", "mensagem": "Ok"}],
    "comunicados_artes": [{"id": "ca-1", "colaborador_nome": "Ariana", "tipo_comunicado": "aniversario_colaborador", "data_evento": "2026-12-15", "status_arte": "enviado"}],
    "comunicados_log": [{"id": "cl-1", "tipo_comunicado": "aniversario_colaborador", "status": "enviado", "destinatarios": ["a@b.com", "c@d.com"], "data_envio": "2026-12-01T08:00:00-03:00"}],
    "comunicados_config": [{"id": "cconf-1", "tipo_comunicado": "aniversario_colaborador", "ativo": True}],
    "fila_emails": [{"id": "fe-1", "destinatario": "ariana@interlub.com", "assunto": "Chamado aberto", "corpo_html": "<html><body>SEGREDO_HTML_LONGO</body></html>", "status": "enviado", "data_criacao": "2026-12-10T10:00:00-03:00"}],
    "configuracoes": [{"id": "cfg-1", "chave": "diretor_email", "valor": "vtorres@interlub.com"}]
}

def parse_range_params(url, headers):
    from urllib.parse import urlparse, parse_qs
    qs = parse_qs(urlparse(url).query)
    if "offset" in qs and "limit" in qs:
        offset = int(qs["offset"][0])
        limit = int(qs["limit"][0])
        return offset, offset + limit - 1
    rng = headers.get("range", "")
    if "-" in rng:
        parts = rng.split("-")
        return int(parts[0]), int(parts[1])
    return 0, 999

def run_tests():
    chamados_calls = []

    with sync_playwright() as p:
        print("\n========================================================")
        print("  TESTE E2E: EXPORTAÇÃO GERAL POWER BI (/Resumo)")
        print("========================================================\n")
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 960}, accept_downloads=True)
        page = context.new_page()

        page.on("pageerror", lambda err: print(f"  [PAGE ERROR] {err}"))
        page.on("console", lambda msg: print(f"  [CONSOLE {msg.type}] {msg.text}") if msg.type == "error" else None)

        def handle_auth(route):
            route.fulfill(
                status=200,
                content_type="application/json",
                body=json.dumps({
                    "id": MOCK_ADMIN["id"],
                    "email": MOCK_ADMIN["email"],
                    "user_metadata": {"full_name": MOCK_ADMIN["name"], "role": "admin"},
                    "app_metadata": {"role": "admin"}
                })
            )

        def handle_rest(route):
            url = route.request.url
            table = url.split("/rest/v1/")[1].split("?")[0]
            rows = MOCK_TABLES.get(table, [])

            start, end = parse_range_params(url, route.request.headers)
            if table == "chamados":
                chamados_calls.append(f"{start}-{end}")
            sliced = rows[start : end + 1]

            accept = route.request.headers.get("accept", "")
            if "application/vnd.pgrst.object+json" in accept or "application/vnd.pgrst.object" in accept:
                obj = sliced[0] if sliced else None
                route.fulfill(status=200, content_type="application/json", body=json.dumps(obj))
            else:
                route.fulfill(status=200, content_type="application/json", body=json.dumps(sliced))

        bi_state = {
            "configurado": False,
            "token": None,
            "usando_env_token": False,
            "ttl_minutos": 60,
            "cache": {
                "disponivel": False,
                "cache_hits": 0,
                "queries_economizadas": 0
            }
        }

        def handle_bi_api(route):
            req = route.request
            if req.method == "POST":
                body = json.loads(req.post_data or "{}")
                act = body.get("action")
                if act == "gerar_token":
                    bi_state["configurado"] = True
                    bi_state["token"] = "tok_playwright_teste_1234567890"
                elif act == "configurar":
                    bi_state["ttl_minutos"] = body.get("ttl_minutos", 60)
                elif act == "revogar_token":
                    bi_state["configurado"] = False
                    bi_state["token"] = None
                elif act == "atualizar_cache":
                    bi_state["cache"] = {
                        "disponivel": True,
                        "gerado_em": "2026-12-10T17:00:00-03:00",
                        "idade_segundos": 0,
                        "total_registros": 1100,
                        "tamanho_kb": 420.5,
                        "queries_supabase_executadas": 14,
                        "cache_hits": 2,
                        "queries_economizadas": 28
                    }
                route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, **bi_state}))
                return

            route.fulfill(status=200, content_type="application/json", body=json.dumps(bi_state))

        page.route("**/auth/v1/**", handle_auth)
        page.route("**/rest/v1/*", handle_rest)
        page.route("http://localhost:5173/api/biExport*", handle_bi_api)

        fake_session = {
            "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhZG1pbi0wMSIsImV4cCI6OTk5OTk5OTk5OX0.fake",
            "refresh_token": "fake-refresh-token",
            "expires_in": 360000,
            "expires_at": 9999999999,
            "token_type": "bearer",
            "user": {
                "id": MOCK_ADMIN["id"],
                "email": MOCK_ADMIN["email"],
                "app_metadata": {"role": "admin"},
                "user_metadata": {"full_name": MOCK_ADMIN["name"], "role": "admin"},
                "aud": "authenticated",
                "role": "authenticated"
            }
        }

        page.add_init_script(f"""
            localStorage.setItem('techcontrol_supabase_auth_v1', JSON.stringify({json.dumps(fake_session)}));
            sessionStorage.setItem('techcontrol_user_cache', JSON.stringify({json.dumps(MOCK_ADMIN)}));
        """)

        page.goto("http://localhost:5173/Resumo", wait_until="networkidle")
        time.sleep(0.8)
        print("0. URL atual:", page.url)

        # Verifica renderizacao do painel Power BI Automatico e tela principal
        assert page.locator("text=Power BI Automático (Ao Vivo)").is_visible(), "Card Power BI Automático não visível!"
        assert page.locator("text=Exportar Base Completa do TechControl").is_visible(), "Título principal não visível!"
        assert page.locator("text=Módulos e Tabelas Incluídos (31 de 31)").is_visible(), "Contagem 31 de 31 não visível!"

        # Testa fluxo Power BI Automatico: gerar token -> baixar .tmdl -> abrir modal DAX -> baixar Excel Modelado
        page.locator("button:has-text('Gerar Link Automático')").wait_for(state="visible", timeout=5000)
        page.locator("button:has-text('Gerar Link Automático')").click()
        page.locator("button:has-text('Baixar Script TMDL (.tmdl)')").wait_for(state="visible", timeout=5000)

        with page.expect_download(timeout=15000) as zip_dl_info:
            page.locator("button:has-text('Baixar Projeto Power BI Pronto (.zip)')").click()
        zip_dl = zip_dl_info.value
        zip_path = os.path.join(ARTIFACT_DIR, "teste_TechControl_PowerBI_Pronto.zip")
        zip_dl.save_as(zip_path)
        import zipfile
        with zipfile.ZipFile(zip_path, "r") as zf:
            assert zf.testzip() is None, "ZIP gerado está corrompido!"
            znames = zf.namelist()
            assert "TechControl_BI/TechControl_BI.pbip" in znames, "Falta TechControl_BI.pbip no ZIP!"
            assert "TechControl_BI/TechControl_BI.Report/definition/pages/p07pessoas/page.json" in znames, "Faltam as 7 abas PBIR no ZIP!"
            assert "TechControl_BI/TechControl_BI.SemanticModel/definition/relationships.tmdl" in znames, "Faltam relacionamentos no ZIP!"
        print(f"0a. Projeto Power BI ZIP validado ({len(znames)} arquivos)!")

        with page.expect_download(timeout=15000) as tmdl_dl_info:
            page.locator("button:has-text('Baixar Script TMDL (.tmdl)')").click()
        tmdl_dl = tmdl_dl_info.value
        tmdl_path = os.path.join(ARTIFACT_DIR, "teste_TechControl_Modelo_Completo.tmdl")
        tmdl_dl.save_as(tmdl_path)
        with open(tmdl_path, "r", encoding="utf-8") as f:
            tmdl_txt = f.read()
        assert tmdl_txt.startswith("createOrReplace"), "TMDL não começou com createOrReplace!"
        assert "tok_playwright_teste_1234567890" in tmdl_txt, "Token não embutido no TMDL!"
        assert "table fChamadosTI" in tmdl_txt and "relationship rel_chamados_data_abertura" in tmdl_txt, "Estrutura TMDL incompleta!"
        print("0b. Script TMDL validado com sucesso!")

        page.locator("button:has-text('Power Query M / Medidas DAX')").click()
        page.locator("text=Consultas Power Query (M)").first.wait_for(state="visible", timeout=5000)
        page.locator("button:has-text('Lista de Medidas DAX')").click()
        page.locator("text=Total Chamados TI").first.wait_for(state="visible", timeout=5000)
        page.keyboard.press("Escape")
        time.sleep(0.2)

        with page.expect_download(timeout=30000) as modelado_dl_info:
            page.locator("button:has-text('Excel Modelado (BI-Ready)')").click()
        modelado_dl = modelado_dl_info.value
        modelado_path = os.path.join(ARTIFACT_DIR, "teste_TechControl_PowerBI_Modelado.xlsx")
        modelado_dl.save_as(modelado_path)
        verify_modelado = f"""
        const XLSX = require('xlsx');
        const wb = XLSX.readFile({json.dumps(modelado_path)}, {{ cellDates: true }});
        console.log('MODELADO_SHEETS=' + JSON.stringify(wb.SheetNames));
        if (wb.SheetNames.length !== 15) throw new Error('Esperado 15 abas Star Schema, veio ' + wb.SheetNames.length);
        if (!wb.SheetNames.includes('dCalendario') || !wb.SheetNames.includes('fChamadosTI')) throw new Error('Faltando dCalendario ou fChamadosTI');
        """
        m_res = subprocess.run(["node", "-e", verify_modelado], cwd=REPO_DIR, capture_output=True, text=True, check=True)
        print("0c. Excel Modelado (Star Schema) validado:\n" + m_res.stdout.strip())

        screenshot_tela = os.path.join(ARTIFACT_DIR, "teste_exportacao_bi_tela.png")
        page.screenshot(path=screenshot_tela, full_page=True)
        print(f"1. Tela principal validada! Screenshot: {screenshot_tela}")

        # Testa exportacao Excel e captura download
        print("2. Clicando em 'Exportar Excel Completo (.xlsx)'...")
        with page.expect_download(timeout=30000) as download_info:
            page.locator("button:has-text('Exportar Excel Completo (.xlsx)')").click()
        download = download_info.value

        xlsx_path = os.path.join(ARTIFACT_DIR, "teste_TechControl_Base_Completa_BI.xlsx")
        download.save_as(xlsx_path)
        print(f"   Download concluído: {download.suggested_filename} -> {xlsx_path}")

        # Aguarda card de resumo aparecer na tela
        time.sleep(0.5)
        assert page.locator("text=Resumo da Extração:").is_visible(), "Card de resumo não apareceu após download!"
        screenshot_resumo = os.path.join(ARTIFACT_DIR, "teste_exportacao_bi_resultado.png")
        page.locator("text=Resumo da Extração:").scroll_into_view_if_needed()
        page.screenshot(path=screenshot_resumo)

        # Verifica paginacao em chamados (0-999 e 1000-1999)
        print(f"3. Chamadas de paginação em 'chamados': {chamados_calls}")
        assert len(chamados_calls) >= 2, f"Esperado >= 2 páginas para 1050 chamados, recebeu {chamados_calls}"

        # Valida conteudo real do arquivo XLSX gerado usando Node + SheetJS
        verify_script = f"""
        const XLSX = require('xlsx');
        const wb = XLSX.readFile({json.dumps(xlsx_path)}, {{ cellDates: true }});
        console.log('SHEET_COUNT=' + wb.SheetNames.length);
        console.log('SHEETS=' + JSON.stringify(wb.SheetNames));

        const chamados = XLSX.utils.sheet_to_json(wb.Sheets['Chamados_TI']);
        if (chamados.length !== 1050) throw new Error('Esperado 1050 chamados, veio ' + chamados.length);
        const firstCh = chamados[0];
        if (typeof firstCh.tempo_resolucao_minutos !== 'number') throw new Error('tempo_resolucao_minutos nao e number!');
        const dStr = firstCh.created_date instanceof Date ? firstCh.created_date.toISOString() : String(firstCh.created_date);
        console.log('FIRST_CHAMADO_DATE=' + dStr);
        if (!dStr.startsWith('2026-12-10T23:30')) throw new Error('Data de Brasilia deslocou! Veio: ' + dStr);

        const colabs = XLSX.utils.sheet_to_json(wb.Sheets['Colaboradores']);
        const c0 = colabs[0];
        for (const forbidden of ['senha_portal', 'senha_microsoft', 'senha_login_maquina', 'senhas_sistemas']) {{
          if (forbidden in c0) throw new Error('Coluna sensivel vazou: ' + forbidden);
        }}

        const reqs = XLSX.utils.sheet_to_json(wb.Sheets['Requisicoes_Compra']);
        if ('token_aprovacao' in reqs[0]) throw new Error('token_aprovacao vazou!');
        if (typeof reqs[0].cotacao_valor !== 'number') throw new Error('cotacao_valor nao e number!');

        const reqHist = XLSX.utils.sheet_to_json(wb.Sheets['Requisicoes_Hist']);
        if (reqHist.length !== 2) throw new Error('Esperado 2 eventos em Requisicoes_Hist, veio ' + reqHist.length);

        const salasRes = XLSX.utils.sheet_to_json(wb.Sheets['Agendamentos_Salas']);
        if (salasRes[0].sala_nome !== 'Sala de Treinamento') throw new Error('sala_nome nao enriquecido: ' + salasRes[0].sala_nome);

        const emails = XLSX.utils.sheet_to_json(wb.Sheets['Fila_Emails']);
        if ('corpo_html' in emails[0]) throw new Error('corpo_html nao foi omitido!');

        console.log('XLSX_AUDIT_OK');
        """
        res = subprocess.run(["node", "-e", verify_script], cwd=REPO_DIR, capture_output=True, text=True, check=True)
        print("4. Auditoria do XLSX gerado:\n" + res.stdout.strip())

        # Testa troca de abas existentes ('Por Usuário' e 'Disponíveis')
        page.locator("button[role='tab']:has-text('Por Usuário')").click()
        time.sleep(0.3)
        assert page.locator("text=Equipamentos por Usuário").is_visible(), "Aba Por Usuário falhou!"
        page.locator("button[role='tab']:has-text('Disponíveis')").click()
        time.sleep(0.3)
        assert page.locator("text=Equipamentos Disponíveis").is_visible(), "Aba Disponíveis falhou!"
        print("5. Abas existentes ('Por Usuário' e 'Disponíveis') preservadas e funcionando!")

        browser.close()
        print("\n========================================================")
        print("  TODOS OS TESTES DA EXTRAÇÃO GERAL POWER BI PASSARAM!")
        print("========================================================\n")

if __name__ == "__main__":
    run_tests()
