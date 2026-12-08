# Firebase Auth emulator, for local development only. There is no official image, and this avoids
# depending on a third party. The emulator is JavaScript and needs no Java, unlike other emulators.
FROM node:24.23.0-trixie-slim

# No install scripts: the Auth emulator does not need what they build. This version is exact, but
# firebase-tools publishes no lockfile, so its own dependencies can change between clean builds.
RUN npm install --global --ignore-scripts firebase-tools@15.34.2

WORKDIR /home/node/emulator
COPY firebase.json ./
# The emulator writes its logs to the working folder.
RUN chown -R node:node /home/node/emulator
USER node

EXPOSE 9099
# A project ID starting with `demo-` is a demo project: it has no live resources, and anything that
# is not emulated fails instead of reaching a real Firebase project.
CMD ["firebase", "emulators:start", "--only", "auth", "--project", "demo-cocotta"]
