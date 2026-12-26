x=$1; node film.js seg $x > v2/$x.log 2>&1 && echo ok $x >> v2/done || echo FAIL $x >> v2/done
