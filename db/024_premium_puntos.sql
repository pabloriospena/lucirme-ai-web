-- Personas, Premium con puntos (Reglas LuciRMe sección 3; Pablo, 9 y 17 dic 2026).
-- Un mes de Premium se canjea por 1.200 puntos con el reparto de siempre (aprender y redes hasta el 20 % cada uno,
-- invitados al menos el 60 %). Quien logra 16 invitados reales en un mes tiene ese mes gratis.
-- Los dos quedan como pagos de Premium por adelantado: proveedor 'puntos' en premium_personas y 'puntos' o 'invitados'
-- en premium_pagos, con moneda 'PTS'. Los puntos gastados se guardan aquí para el saldo y para revocar si hay trampa.
-- Se puede correr más de una vez. Aplicar en producción antes de publicar, con el sí de Pablo.
alter table premium_personas drop constraint if exists premium_personas_proveedor_check;
alter table premium_personas add constraint premium_personas_proveedor_check check (proveedor in ('wompi', 'polar', 'puntos'));
alter table premium_pagos drop constraint if exists premium_pagos_proveedor_check;
alter table premium_pagos add constraint premium_pagos_proveedor_check check (proveedor in ('wompi', 'polar', 'puntos', 'invitados'));
alter table premium_pagos drop constraint if exists premium_pagos_moneda_check;
alter table premium_pagos add constraint premium_pagos_moneda_check check (moneda in ('COP', 'USD', 'PTS'));
alter table premium_pagos add column if not exists puntos_invitacion int not null default 0 check (puntos_invitacion >= 0);
alter table premium_pagos add column if not exists puntos_aprendizaje int not null default 0 check (puntos_aprendizaje >= 0);
alter table premium_pagos add column if not exists puntos_redes int not null default 0 check (puntos_redes >= 0);
alter table premium_pagos add column if not exists revocado_at timestamptz;
