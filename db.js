const mongoose = require('mongoose')
const { mongodbUri } = require('./env.json')

mongoose.connect(mongodbUri).then(() => {
    console.log(`Database Connected!`)
})