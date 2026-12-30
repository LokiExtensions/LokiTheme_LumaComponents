#!/bin/bash
# The 2.4.7-p10 and 2.4.8 images lack test framework patches and tools that newer images ship:
# MariaDB 11 clients require TLS by default, BusyBox ps cannot report memory usage and libxml 2.13
# rejects the non-deterministic core esconfig.xsd.
XSD=vendor/magento/module-elasticsearch/etc/esconfig.xsd
if grep -q mixedDataType "$XSD"; then sed -i '/name="default"/d' "$XSD"; fi

if ! ps --pid $$ --format rss --no-headers >/dev/null 2>&1; then
  apk add --no-cache procps
fi

if ! command -v socat >/dev/null; then
  apk add --no-cache socat
fi

for BINARY in mariadb mariadb-dump; do
  cat > "/usr/local/bin/$BINARY" <<EOF
#!/bin/sh
case "\$1" in
  --defaults-*) DEFAULTS="\$1"; shift; exec /usr/bin/$BINARY "\$DEFAULTS" --skip-ssl "\$@" ;;
  *) exec /usr/bin/$BINARY --skip-ssl "\$@" ;;
esac
EOF
  chmod +x "/usr/local/bin/$BINARY"
done
