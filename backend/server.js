import express from "express"
import mongoose from "mongoose"
import cors from "cors"
import "dotenv/config"


const app = express();
const PORT = 6969;

app.use(cors())
app.use(express.json())

mongoose.connect(process.env.MONGO_URI).then(() =>{
    console.log("conectat frate");
}).catch((e) =>{
    console.log("pana mea",e); 
})

const userSchema = new mongoose.Schema({
    name: String,
    parola: String,
})

const userModel = new mongoose.model('users', userSchema);

app.post("/user-post", async (req, res) =>{

    console.log(req.body);
    userModel.create({
        name: req.body.name,
        parola: req.body.parola
    });

    res.status(200).send()
})

app.listen(PORT, () =>{
    console.log("bine maaa");
})