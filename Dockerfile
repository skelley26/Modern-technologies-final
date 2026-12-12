FROM nginx:alpine
# copy website html and other files in the directory and use own nginx config
COPY index.html recipes.html styles.css recipes.css script.js recipes.js /usr/share/nginx/html/
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080
# use port 8080