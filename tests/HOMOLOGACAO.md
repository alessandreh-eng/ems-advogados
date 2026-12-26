# Roteiro de homologação — EMS 2.0.0-rc1

Trabalhe exclusivamente com base fictícia e uma origem de teste diferente de produção.

| Teste | Ação | Resultado esperado |
|---|---|---|
| H01 | Abrir em desktop, 1366×768 | Logo, login e rodapé sem cortes, console sem erros |
| H02 | Abrir em celular 360×800 e tablet 768×1024 | Sem rolagem horizontal da página; menu e formulários acessíveis |
| H03 | Entrar sem preencher e com senha incorreta | Erro claro; painel permanece oculto |
| H04 | Criar conta fictícia e tentar repetir e-mail | Conta criada; duplicidade rejeitada |
| H05 | Cadastrar cliente, editar e tentar duplicar CPF/CNPJ formatado | Cadastro e edição preservados; duplicação bloqueada |
| H06 | Criar e editar caso vinculado | Vínculo e alterações mantidos |
| H07 | Agendar prazo para hoje e marcar como cumprido | Alerta atualizado e situação correta |
| H08 | Lançar honorário, dar baixa, gerar recibo e imprimir | Valores corretos; prévia e PDF legíveis |
| H09 | Criar/editar modelo e gerar contrato | Texto correto; reabertura conserva campos |
| H10 | Anexar PDF/PNG/DOCX, baixar e excluir | Arquivo íntegro; exclusão recuperável |
| H11 | Cancelar exclusão e confirmar outra | Somente a segunda ação é executada |
| H12 | Após “Salvo localmente”, fechar, reabrir e entrar | Dados preservados; tela inicia bloqueada |
| H13 | Criar segunda conta | Nenhum dado da primeira conta visível |
| H14 | Inspecionar IndexedDB e localStorage no ambiente fictício | Envelope cifrado; nenhum dado administrativo novo em texto claro |
| H15 | Exportar .emsbak; tentar restaurar com senha errada | Senha incorreta recusada; base intacta |
| H16 | Restaurar cópia válida; importar JSON malformado | Restauração bem-sucedida; arquivo inválido não altera a base |
| H17 | Recuperar item da lixeira e ponto local | Registros e vínculos restaurados |
| H18 | Trocar senha e testar a anterior | Antiga recusada; nova acessa a mesma base e histórico |
| H19 | Abrir a mesma conta em duas abas, salvar dados conflitantes | Gravação desatualizada é bloqueada; backup emergencial disponível |
| H20 | Aguardar 15 minutos sem interagir | Sessão bloqueia; nova autenticação necessária |
| H21 | Testar migração antiga em perfil descartável | Nova base cifrada; original preservado |
| H22 | Imprimir contratos/recibos/ficha em A4 | Conteúdo e logo legíveis; sem UI sobreposta |
| H23 | Simular quota/escrita indisponível | Erro de gravação visível; nunca indicar “salvo” |
| H24 | Testar backup externo em outro perfil de navegador | Recuperação com senha correta e sem sobrescrever outra conta |

Após H01–H24, avaliar segurança, privacidade, modelos jurídicos e decidir publicar ou corrigir. Não use dados reais como massa de testes.
