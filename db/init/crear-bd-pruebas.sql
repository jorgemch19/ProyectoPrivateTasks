-- PostgreSQL ejecuta los archivos de esta carpeta solo la PRIMERA vez que arranca
-- (cuando el volumen de datos está vacío).
--
-- Crea una segunda base de datos, solo para las pruebas automáticas.
-- Así las pruebas pueden borrar y crear datos sin tocar nunca los tuyos.
CREATE DATABASE privatetasks_test;
