import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { supabase } from "@/lib/supabase";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShoppingCart, Loader2, Paperclip, X, CheckCircle } from "lucide-react";

export default function NovaRequisicaoForm({ colaborador, onSuccess, onCancel }) {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    item: "",
    material: "",
    cor: "",
    quantidade: 1,
    unidade_medida: "",
    data_necessidade: "",
    centro_custo_codigo: "",
    centro_custo_nome: "",
    valor_unitario_minimo: "",
    valor_unitario_maximo: "",
    valor_minimo: "",
    valor_maximo: "",
    justificativa: "",
    urgencia: "Média",
    fornecedor_sugerido: "",
  });
  const [anexos, setAnexos] = useState([]);
  const [uploadingAnexo, setUploadingAnexo] = useState(false);
  const [submitted, setSubmitted] = useState(null);

  // Busca o e-mail do Diretor Geral configurado no sistema
  const { data: diretorEmail = 'vtorres@interlub.com' } = useQuery({
    queryKey: ['config_diretor_email'],
    queryFn: async () => {
      const { data } = await supabase.from('configuracoes').select('valor').eq('chave', 'diretor_email').maybeSingle();
      return data?.valor?.trim() || 'vtorres@interlub.com';
    },
    staleTime: 1000 * 60 * 10,
  });

  const { data: centrosCusto = [] } = useQuery({
    queryKey: ['centros_custo_ativos'],
    queryFn: () => base44.entities.CentrosCusto.filter({ ativo: true }),
  });

  const createMutation = useMutation({
    mutationFn: async (data) => {
      let numeroRequisicao = '';
      try {
        const { data: rpcNum, error: rpcErr } = await supabase.rpc('proximo_numero_requisicao');
        if (!rpcErr && rpcNum) {
          numeroRequisicao = rpcNum;
        }
      } catch (err) {
        console.warn('Falha ao obter número via RPC, usando fallback:', err);
      }

      if (!numeroRequisicao) {
        numeroRequisicao = `REQ-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
      }

      const parseNullableNumber = (val) => {
        if (val === "" || val === null || val === undefined) return null;
        const num = Number(val);
        return isNaN(num) ? null : num;
      };

      const tokenDiretor = crypto.randomUUID().replace(/-/g, '');
      const finalDiretorEmail = diretorEmail || 'vtorres@interlub.com';

      const requisicaoPayload = {
        ...data,
        quantidade: Number(data.quantidade) || 1,
        unidade_medida: data.unidade_medida?.trim() || null,
        data_necessidade: data.data_necessidade || null,
        material: data.material?.trim() || null,
        cor: data.cor?.trim() || null,
        fornecedor_sugerido: data.fornecedor_sugerido?.trim() || null,
        valor_unitario_minimo: parseNullableNumber(data.valor_unitario_minimo),
        valor_unitario_maximo: parseNullableNumber(data.valor_unitario_maximo),
        valor_minimo: parseNullableNumber(data.valor_minimo),
        valor_maximo: parseNullableNumber(data.valor_maximo),
        numero_requisicao: numeroRequisicao,
        colaborador_id: colaborador.id,
        colaborador_nome: colaborador.nome_completo,
        colaborador_email: colaborador.email,
        colaborador_area: colaborador.area,
        aprovador_id: colaborador.responsavel_id || null,
        aprovador_nome: 'Diretoria Geral (Valter Alves Torres)',
        aprovador_email: finalDiretorEmail,
        status: 'Aguardando Diretor',
        token_aprovacao: tokenDiretor,
        anexos: anexos,
        historico: [{
          data_hora: new Date().toISOString(),
          tipo: 'abertura',
          descricao: 'Requisição aberta pelo colaborador. Enviada diretamente para autorização da Diretoria.',
          usuario: colaborador.nome_completo,
          numero_requisicao: numeroRequisicao,
          anexos: anexos || [],
          token_gerado: tokenDiretor
        }],
      };

      const requisicao = await base44.entities.RequisicaoCompras.create(requisicaoPayload);

      // Notifica Diretor Geral por e-mail com link direto para liberação
      if (finalDiretorEmail) {
        base44.functions.invoke('notificarAprovadorRequisicao', {
          aprovador_email: finalDiretorEmail,
          aprovador_nome: 'Valter Alves Torres',
          requisicao_id: requisicao.id,
          numero_requisicao: numeroRequisicao,
          numero: numeroRequisicao,
          colaborador_nome: colaborador.nome_completo,
          colaborador_email: colaborador.email,
          item: requisicaoPayload.item,
          quantidade: requisicaoPayload.quantidade,
          unidade_medida: requisicaoPayload.unidade_medida,
          data_necessidade: requisicaoPayload.data_necessidade,
          urgencia: requisicaoPayload.urgencia,
          justificativa: requisicaoPayload.justificativa,
          valor_minimo: requisicaoPayload.valor_minimo,
          valor_maximo: requisicaoPayload.valor_maximo,
          valor_unitario_minimo: requisicaoPayload.valor_unitario_minimo,
          valor_unitario_maximo: requisicaoPayload.valor_unitario_maximo,
          centro_custo_nome: requisicaoPayload.centro_custo_nome,
          token_aprovacao: tokenDiretor
        }).catch((err) => { console.error('Erro ao notificar diretor:', err); });
      }

      return numeroRequisicao;
    },
    onSuccess: (numero) => {
      queryClient.invalidateQueries({ queryKey: ['portal_requisicoes'] });
      queryClient.invalidateQueries({ queryKey: ['painel_aprovador_reqs'] });
      queryClient.invalidateQueries({ queryKey: ['admin_requisicoes'] });
      setSubmitted(numero);
      if (onSuccess) onSuccess();
    },
  });

  const set = (field, value) => setFormData(prev => ({ ...prev, [field]: value }));

  const handleQuantidadeChange = (qtd) => {
    const qtdNum = Number(qtd);
    setFormData(prev => {
      const next = { ...prev, quantidade: qtdNum };
      if (prev.valor_unitario_minimo && !isNaN(Number(prev.valor_unitario_minimo))) {
        next.valor_minimo = (Number(prev.valor_unitario_minimo) * (qtdNum || 1)).toFixed(2);
      }
      if (prev.valor_unitario_maximo && !isNaN(Number(prev.valor_unitario_maximo))) {
        next.valor_maximo = (Number(prev.valor_unitario_maximo) * (qtdNum || 1)).toFixed(2);
      }
      return next;
    });
  };

  const handleUnitMinChange = (val) => {
    setFormData(prev => {
      const next = { ...prev, valor_unitario_minimo: val };
      if (val !== "" && !isNaN(Number(val))) {
        const qtd = Number(prev.quantidade) || 1;
        next.valor_minimo = (Number(val) * qtd).toFixed(2);
      } else if (val === "") {
        next.valor_minimo = "";
      }
      return next;
    });
  };

  const handleUnitMaxChange = (val) => {
    setFormData(prev => {
      const next = { ...prev, valor_unitario_maximo: val };
      if (val !== "" && !isNaN(Number(val))) {
        const qtd = Number(prev.quantidade) || 1;
        next.valor_maximo = (Number(val) * qtd).toFixed(2);
      } else if (val === "") {
        next.valor_maximo = "";
      }
      return next;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.item.trim() || !formData.justificativa.trim()) return;
    createMutation.mutate(formData);
  };

  if (submitted) {
    return (
      <div className="text-center p-8">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle className="w-8 h-8 text-green-600" />
        </div>
        <h2 className="text-2xl font-bold mb-2">Requisição Enviada!</h2>
        <div className="bg-yellow-50 border-2 border-yellow-300 rounded-lg p-4 my-4">
          <p className="text-sm text-yellow-800 mb-1 font-semibold">Número da Requisição:</p>
          <p className="text-3xl font-bold font-mono">{submitted}</p>
        </div>
        <p className="text-muted-foreground text-sm mb-6">Sua requisição foi enviada para aprovação do seu responsável.</p>
        <Button onClick={onSuccess} className="bg-emerald-600 hover:bg-emerald-700 w-full">Ver Minhas Requisições</Button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
          <ShoppingCart className="w-6 h-6 text-emerald-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Nova Requisição de Compra</h1>
          <p className="text-muted-foreground text-sm">Solicitante: {colaborador.nome_completo}</p>
        </div>
      </div>

      {!colaborador?.responsavel_id && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
          <p className="text-amber-800 text-sm font-medium">⚠️ Atenção: você não possui um responsável/aprovador vinculado ao seu cadastro. Solicite ao administrador que configure isso antes de abrir uma requisição.</p>
        </div>
      )}

      {colaborador?.responsavel_id && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 text-sm text-blue-800">
          <strong>Aprovador responsável:</strong> {colaborador.responsavel_nome || 'Diretoria Geral'}
        </div>
      )}

      <Card className="shadow-xl">
        <form onSubmit={handleSubmit}>
          <CardContent className="pt-6 space-y-5">
            <div>
              <Label>Item / Produto <span className="text-red-500">*</span></Label>
              <Input
                required
                className="mt-1"
                placeholder="Descreva o item com precisão (Ex: Folha Sulfite A4, Notebook Dell, Cadeira Giratória)"
                value={formData.item}
                onChange={e => set('item', e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Evite nomes genéricos como "Material de escritório" ou "Peça". Especifique o que precisa ser comprado.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Material / Especificação (opcional)</Label>
                <Input
                  className="mt-1"
                  placeholder="Ex: Sulfite 75g (Chamex), Aço, Plástico, Madeira"
                  value={formData.material}
                  onChange={e => set('material', e.target.value)}
                />
              </div>
              <div>
                <Label>Cor (opcional)</Label>
                <Input
                  className="mt-1"
                  placeholder="Ex: Preto, Branco, Cinza, Amarelo"
                  value={formData.cor}
                  onChange={e => set('cor', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label>Quantidade <span className="text-red-500">*</span></Label>
                <Input
                  required
                  type="number"
                  min="1"
                  className="mt-1"
                  value={formData.quantidade}
                  onChange={e => handleQuantidadeChange(e.target.value)}
                />
              </div>
              <div>
                <Label>Unidade de Medida</Label>
                <Input
                  className="mt-1"
                  placeholder="Ex: un, pc, pct, cx, L, Kg"
                  value={formData.unidade_medida}
                  onChange={e => set('unidade_medida', e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground mt-1">Texto livre (ex: un, pc, pct, cx, L, Kg)</p>
              </div>
              <div>
                <Label>Data da Necessidade</Label>
                <Input
                  type="date"
                  className="mt-1"
                  value={formData.data_necessidade}
                  onChange={e => set('data_necessidade', e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground mt-1">Data limite que você precisa do item</p>
              </div>
            </div>

            <div>
              <Label>Urgência</Label>
              <Select value={formData.urgencia} onValueChange={v => set('urgencia', v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["Baixa", "Média", "Alta", "Urgente"].map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Centro de Custo <span className="text-red-500">*</span></Label>
              <p className="text-xs text-muted-foreground mb-2">Selecione o centro de custo onde esta compra será alocada</p>
              <Select
                value={formData.centro_custo_codigo}
                onValueChange={v => {
                  const cc = centrosCusto.find(c => c.codigo === v);
                  set('centro_custo_codigo', v);
                  set('centro_custo_nome', cc?.nome || '');
                }}
              >
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione o centro de custo..." /></SelectTrigger>
                <SelectContent>
                  {[...centrosCusto].sort((a, b) => String(a.codigo).localeCompare(String(b.codigo))).map(cc => (
                    <SelectItem key={cc.id} value={cc.codigo}>{cc.codigo} — {cc.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Valor Unitário Estimado (opcional)</Label>
              <p className="text-xs text-muted-foreground mb-2">Valor de uma unidade do item (range mín–máx) — preenchimento opcional</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    className="mt-1 pl-9"
                    placeholder="Mín. unit."
                    value={formData.valor_unitario_minimo}
                    onChange={e => handleUnitMinChange(e.target.value)}
                  />
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    className="mt-1 pl-9"
                    placeholder="Máx. unit."
                    value={formData.valor_unitario_maximo}
                    onChange={e => handleUnitMaxChange(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div>
              <Label>Valor Total Estimado (opcional)</Label>
              <p className="text-xs text-muted-foreground mb-2">Valor total da compra (range mín–máx) — preenchimento opcional</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    className="mt-1 pl-9"
                    placeholder="Mín. total"
                    value={formData.valor_minimo}
                    onChange={e => set('valor_minimo', e.target.value)}
                  />
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    className="mt-1 pl-9"
                    placeholder="Máx. total"
                    value={formData.valor_maximo}
                    onChange={e => set('valor_maximo', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div>
              <Label>Justificativa <span className="text-red-500">*</span></Label>
              <Textarea
                required
                rows={4}
                className="mt-1"
                placeholder="Explique por que este item é necessário e como será utilizado..."
                value={formData.justificativa}
                onChange={e => set('justificativa', e.target.value)}
              />
            </div>

            <div>
              <Label>Fornecedor Sugerido (opcional)</Label>
              <Input
                className="mt-1"
                placeholder="Ex: Amazon, Magazine Luiza, fornecedor específico"
                value={formData.fornecedor_sugerido}
                onChange={e => set('fornecedor_sugerido', e.target.value)}
              />
            </div>

            <div>
              <Label className="flex items-center gap-2"><Paperclip className="w-4 h-4" />Anexos (opcional)</Label>
              <p className="text-xs text-muted-foreground mb-2">Cotações, referências ou documentos relevantes</p>
              <label className="flex items-center gap-2 cursor-pointer border-2 border-dashed border-border rounded-lg p-4 hover:border-emerald-400 transition-colors">
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                  className="hidden"
                  disabled={uploadingAnexo}
                  onChange={async (e) => {
                    const files = Array.from(e.target.files);
                    if (!files.length) return;
                    setUploadingAnexo(true);
                    const novos = [...anexos];
                    for (const file of files) {
                      const { file_url } = await base44.integrations.Core.UploadFile({ file });
                      novos.push({ file_url, file_name: file.name, file_type: file.type });
                    }
                    setAnexos(novos);
                    setUploadingAnexo(false);
                    e.target.value = "";
                  }}
                />
                {uploadingAnexo
                  ? <><Loader2 className="w-4 h-4 animate-spin text-emerald-600" /><span className="text-sm text-emerald-600">Enviando...</span></>
                  : <><Paperclip className="w-4 h-4 text-muted-foreground" /><span className="text-sm text-muted-foreground">Clique para anexar arquivos</span></>
                }
              </label>
              {anexos.length > 0 && (
                <div className="mt-2 space-y-1">
                  {anexos.map((a, i) => (
                    <div key={i} className="flex items-center justify-between bg-muted/50 rounded px-3 py-1.5 text-sm">
                      <span className="truncate">📎 {a.file_name}</span>
                      <button type="button" onClick={() => setAnexos(prev => prev.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-destructive ml-2">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
          <div className="border-t p-5 flex justify-between">
            <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
            <Button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Enviando...</> : "Enviar Requisição"}
            </Button>
          </div>
        </form>
      </Card>

      {createMutation.isError && (
        <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-3 text-red-800 text-sm">
          {createMutation.error?.message}
        </div>
      )}
    </div>
  );
}