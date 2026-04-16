FROM postgres:15-alpine

# The initialization scripts in /docker-entrypoint-initdb.d/ are executed
# when the container starts for the first time
COPY init.sql /docker-entrypoint-initdb.d/
