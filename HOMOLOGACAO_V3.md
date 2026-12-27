# EMS Advogados 3.0.0-rc1 — escritório compartilhado (HOMOLOGAÇÃO)

**Não substituir a página publicada nem importar dados reais antes da homologação.**

A candidata deriva da versão auditada 2.1.0-rc1 e inclui os módulos de clientes, casos, prazos, financeiro, modelos, documentos, contratos, configurações, lixeira e backup. A página atualmente publicada é preservada. A branch proposta precisa ser revisada contra eventuais ajustes posteriores da página atual.

## O que está pronto
- Backend separado no projeto Supabase EMS-Advogados. Esquema aditivo, nenhuma alteração no cofre antigo de recuperação.
- Base única por escritório. Autenticação por Supabase Auth com e-mail confirmado e autorização explícita por administrador. Não há autorização automática por cadastro.
- Administrador: gerencia usuários e perfis, lê e altera a base, importa e recupera revisões. Editor: lê e modifica os módulos comuns; não administra usuários nem recupera revisões. Consulta: lê o conteúdo comum, incluindo documentos, sem gravação. Bloqueado: sem acesso.
- RLS, grants mínimos, funções de gravação com verificação de papel, identidade e revisão. Nenhum segredo no HTML; utiliza chave publicável. O sinal Realtime contém apenas revisão e data; o conteúdo não é publicado via Realtime.
- Gravação de snapshot JSONB com compare-and-swap, idempotência e até 5 revisões anteriores. Atualização via WebSocket e consulta periódica a cada 4 segundos. Formulários abertos são protegidos de atualização automática; clique em Sincronizar agora após salvar ou descartar o formulário.
- Nenhuma gravação de dados de negócio em localStorage/IndexedDB pelo novo fluxo. Login online, tokens em memória, autenticação necessária a cada reabertura. Sem modo offline: alterações em memória ainda não confirmadas precisam ser preservadas por backup.
- Backup portátil AES-GCM/PBKDF2 e migração manual de backup/antigo cofre (somente administrador; nunca apaga origem). A senha do backup é a senha usada na sessão em que foi exportado.
- A base é armazenada no Postgres em JSONB sob controle de acesso; não é criptografia ponta a ponta. Administradores da infraestrutura/projeto podem acessar dados. Para informações jurídicas reais, revisar política de acesso, retenção, tratamento de documentos e segurança, incluindo backup independente e auditoria. O histórico de revisões não é uma trilha de auditoria completa e imutável.
- Limite servidor: 8 MiB de JSONB textual por snapshot; limite cliente de 7,5 MiB antes da serialização Postgres. Anexos compartilham esse limite. Versão posterior deve mover arquivos grandes para Storage privado com políticas e versionamento.

## Testar em dois navegadores
1. Use apenas dados fictícios. Salve uma cópia do HTML numa pasta. No terminal da pasta, execute `python -m http.server 8080 --bind 127.0.0.1`; abra `http://localhost:8080/EMS_Advogados_v3.0.0-rc1.html`. Se preferir, renomeie a cópia para index.html e abra http://localhost:8080/ (redirect já autorizado). O login de produção não altera a página publicada.
2. Entre com a conta de administradora já confirmada no Supabase. Nenhum dado de cliente foi importado. A base começa vazia (rev. 0).
3. Crie um cliente fictício. Aguarde “Sincronizado na nuvem · rev. 1”. Abra outra janela ou outro dispositivo e entre com uma conta liberada. Verifique se o registro aparece; altere um prazo no segundo aparelho e confira o primeiro.
4. Cadastre outro usuário com e-mail confirmado; em Configurações > Equipe e acesso, escolha editor, consulta ou bloqueado. Atente à limitação do SMTP padrão: o envio de confirmação/recuperação a novos destinatários depende de SMTP personalizado. Use contas de teste autorizadas.
5. Teste alterações simultâneas e a proteção contra perda. Se surgir conflito, exporte alterações em backup antes de carregar a nova revisão. Não há mesclagem automática.
6. Teste exportar/ler backup e recuperar uma revisão. Teste bloqueio de usuário. Só depois valide a migração do cofre real e publique no endereço atual.
7. Em produção, o HTML é servido por HTTPS; nunca inclua senha SMTP ou chave secreta no repositório. Não execute cloud.sql novamente no projeto já configurado; é referência de instalação limpa.

## Testes
- SQL com usuários fictícios e rollback: isolamento, permissões, admin inicial, consulta, gravação idempotente, revisão obsoleta, acesso direto bloqueado, escalada bloqueada, histórico e revogação. Nenhuma conta fictícia ou alteração persistiu.
- Node: 14 testes com DOM/REST simulados e Web Crypto real, incluindo sincronização, backup, migração e conflito.
- Chromium local indisponível no laboratório: validação visual, WebSocket ao vivo, fluxo real de login e envio de e-mail ainda não homologados. O teste `browser_mock.mjs` é um roteiro opcional para ambiente com Chromium/Playwright disponíveis.
- A proteção de senhas vazadas no Supabase está desativada; ativar quando disponível e revisar antes do uso profissional.
