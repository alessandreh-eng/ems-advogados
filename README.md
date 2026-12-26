# EMS Advogados — 2.0.0-rc1 (candidata de homologação)

Mendonça & Santos — Advocacia Previdenciária.

**Não publicar na branch `main` antes de homologar.** O aplicativo anterior é preservado no histórico Git. A versão candidata mantém os módulos e modelos jurídicos originais, mas os modelos e documentos devem ser revisados pelo escritório antes do uso profissional.

## Melhorias

- Corrigida a inicialização JavaScript; login, cadastro e recuperação têm um único fluxo.
- Cada conta local tem base própria, protegida por AES-GCM 256 bits, PBKDF2-SHA-256 (600 mil iterações), salt aleatório e IV novo. A chave não extraível permanece em memória durante a sessão. A base cifrada e o histórico são gravados em IndexedDB; as mudanças são enfileiradas imediatamente.
- Revisão de gravação transacional impede que uma versão desatualizada sobrescreva a conta. Indicador de salvamento, erro persistente, tentativa de nova gravação e exportação emergencial.
- Senha mínima de 12 caracteres no cadastro ou troca de senha; sem recuperação por e-mail, pois não há servidor. Sessão encerrada após 15 minutos de inatividade quando a base está salva. Se uma gravação falhar, a interface bloqueia o acesso e mantém o estado pendente em memória para recuperação.
- Backups `.emsbak` cifrados com a senha atual da conta; restauração validada e atômica; até cinco pontos locais cifrados (um automático por dia com alterações, e pontos explícitos). A troca de senha recriptografa o histórico.
- Validação do esquema e de vínculos na importação; CPF/CNPJ por dígitos verificadores e duplicidade normalizada.
- Lixeira por operação, com restauração de vínculos, e histórico local de até 2.000 eventos. Exclusões não são definitivas por padrão.
- Busca global; avisos internos de prazos vencidos/a vencer em sete dias; edição de casos; anexos de clientes (PDF, PNG, JPG, WebP, DOCX, até 8 MB; limite total de 32 MB na base).
- Contratos preservam os dados do formulário para reabertura. Histórico antigo continua acessível em visualização e impressão saneadas. Ficha do cliente, recibo e contrato têm área de impressão.
- Logomarca fornecida pelo escritório (otimizada para web sem alterar proporção), favicon, identidade azul/dourada, ajustes de tela pequena e CSS de impressão.
- CSP restringe scripts e recursos, sem handlers JavaScript inline. Exportações CSV e documentos HTML continuam sendo arquivos em texto claro, com aviso. A CSP por metatag não substitui cabeçalhos de segurança e não impede todos os vetores de ataque.

## Homologação local (sem mexer no site publicado)

1. Baixe o ZIP desta branch, descompacte em uma pasta de teste.
2. Abra um terminal nessa pasta. Com Python instalado, execute `python -m http.server 8080 --bind 127.0.0.1`.
3. Acesse `http://localhost:8080` no navegador. Não abra o HTML diretamente como arquivo; o cofre requer contexto seguro (HTTPS ou localhost).
4. Crie uma conta **fictícia**. Não use dados de clientes reais.
5. Execute `node tests/qa.mjs` para os testes de laboratório (Node 22 ou superior). Esses testes usam Web Crypto real e simulam DOM e IndexedDB; não certificam a persistência real do navegador.
6. A homologação visual/funcional requer navegador real. O roteiro está em `tests/HOMOLOGACAO.md`. Um teste de navegador reproduzível está em `tests/browser.mjs`; requer Playwright instalado.

## Migração de versões antigas

- Contas que possuam base cifrada anterior podem entrar com a senha antiga; a versão candidata lê e autentica o envelope legado, valida-o e cria uma nova base cifrada, sem apagar a original.
- **A cópia legada em texto claro não é automaticamente vinculada a nenhuma conta.** Entre na conta de destino, acesse Configurações, revise o aviso de migração e selecione a opção de importação da cópia antiga. Não prossiga se não puder confirmar a titularidade.
- Confira os registros e vínculos de todos os módulos. Exporte e teste um backup cifrado antes de remover a cópia legada em texto claro. A limpeza é separada e exige confirmação; mantém as bases antigas já cifradas.
- A restauração na tela de login cria uma nova conta (não sobrescreve uma existente). Para restaurar em uma conta existente, entre nela, valide o arquivo e confirme a substituição em Configurações.
- Arquivo antigo incompleto, inconsistente ou corrompido é rejeitado sem sobrescrever a base. Preserve o original para recuperação assistida.
- A execução em localhost não acessa os dados da origem GitHub Pages. Migração real deverá ser testada com cópia de backup legítima, após homologação.

## Limites e uso seguro

Trata-se de sistema local de navegador. Não há sincronização entre equipamentos, autenticação de servidor, RBAC centralizado, trilha de auditoria imutável ou notificação em segundo plano. A conta é identificada pelo e-mail local; ele não é enviado nem verificado externamente. O e-mail, salt, revisões e metadados de tempo são armazenados localmente; o conteúdo administrativo é cifrado. A chave e os registros abertos existem em memória enquanto desbloqueados.

O navegador ou sistema operacional pode apagar dados; mantenha backups fora do navegador em armazenamento protegido. O histórico local não substitui backups externos. Uma falha de energia/fechamento abrupto durante uma escrita assíncrona pode perder alterações ainda não confirmadas. Aguarde “Salvo localmente”. O bloqueio por revisão não faz mesclagem automática; diante de conflito, preserve as alterações em backup, reabra a conta e reconcilie conscientemente.

Não use dados reais antes da homologação e análise de segurança e privacidade do escritório. Os testes de laboratório passaram, mas não equivalem a certificação de segurança, conformidade legal ou auditoria independente.
