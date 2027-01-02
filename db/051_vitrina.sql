-- La vitrina de Los primeros 10 en 3 pasos (prototipo "Los primeros 10, vitrina paso a paso", 2 ene 2027; sobre db/050).
-- "Para quién es" deja de pedirse, se eligen varias redes, LinkedIn cuenta solo con post, se sube la captura de la
-- historia y hay lista de espera porque se abren 2 cupos por día.
-- Solo afloja restricciones y agrega columnas. Se puede correr más de una vez. Aplicar en producción antes de publicar,
-- y solo con el sí de Pablo.
alter table impulsores drop constraint if exists impulsores_para_quien_check;
alter table impulsores alter column para_quien set default '';
alter table impulsores add constraint impulsores_para_quien_check check (char_length(para_quien) <= 100);

alter table impulsores drop constraint if exists impulsores_estado_check;
alter table impulsores add constraint impulsores_estado_check check (estado in ('espera', 'inscrito', 'enviado', 'publicado', 'retirado'));

alter table impulsores add column if not exists sigue boolean not null default false;
alter table impulsores add column if not exists redes text[] not null default '{}';
alter table impulsores add column if not exists posts jsonb not null default '{}';
alter table impulsores add column if not exists captura boolean not null default false;
