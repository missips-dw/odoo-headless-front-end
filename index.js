const express = require("express");
const path = require("path");
const cors = require("cors");
const cookieSession = require("cookie-session");
const { randomInt } = require("crypto");
const multer = require("multer");


const upload = multer({ storage: multer.memoryStorage() })





require("dotenv").config();

const app = express();
app.use(cors());
app.use(cookieSession({ secret: "mySecret" }));
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

const PORT = process.env.PORT || 3000;

const ODOO_API_KEY = process.env.ODOO_API_KEY;
const ODOO_URL = process.env.ODOO_URL;
const ODOO_USERNAME = process.env.ODOO_USERNAME;
const ODOO_DB = process.env.ODOO_DB;








async function jsonRpcCall(service, method, args) {

    try {
        const res = await fetch(`${ODOO_URL}/jsonrpc`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                jsonrpc: "2.0",
                method: "call",
                params: { service, method, args },
                id: Date.now()
            })
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error.data.message || data.error.message);
        return data.result;
    } catch (err) {
        console.error(err);
    }
}



async function createPartner(partnerName, partnerEmail, currentUid) {
    if (!currentUid) return alert("Veuillez d'abord vous connecter.");


    await jsonRpcCall('object', 'execute_kw', [

        ODOO_DB,
        currentUid,
        ODOO_API_KEY
        ,
        'res.partner', 'create',
        [{ partnerName, partnerEmail }]
    ]);
}

async function readPartners(currentUid) {
    if (!currentUid) return alert("Veuillez d'abord vous connecter.");

    await jsonRpcCall('object', 'execute_kw', [
        [
            ODOO_DB,
            currentUid,
            ODOO_API_KEY
        ],
        'res.partner', 'search_read',
        [[]],
        { fields: ['id', 'name', 'email'], limit: 5, order: 'id desc' }
    ]);
}


async function getSales(currentUid) {
    if (!currentUid) return alert("Connectez-vous d'abord");

    await jsonRpcCall(
        'object',         // 1. Service (always 'object' for data calls)
        'execute_kw',     // 2. Method
        [                 // 3. Arguments array

            ODOO_DB,
            currentUid,
            ODOO_API_KEY
            ,
            'sale.order',   // Model name for Sales Orders
            'search_read',  // ORM method
            [[]],           // Domain filter (empty = get all)
            {
                fields: ['id', 'name', 'partner_id', 'amount_total', 'state'],
                limit: 10
            }
        ]
    );
}



async function createProduct(currentUid) {
    await jsonRpcCall('object', 'execute_kw', [

        ODOO_DB,
        currentUid,
        ODOO_API_KEY
        ,
        'product.product',
        'create',
        [{ name: `Product ${randomInt(100)}`, list_price: `${randomInt(100)}` }]
    ]);
}




async function getAvailableModels(currentUid) {
    if (!currentUid) return alert("Please connect first.");

    await jsonRpcCall('object', 'execute_kw', [

        ODOO_DB,
        currentUid,
        ODOO_API_KEY
        ,
        'ir.model',
        'search_read',
        [
            [['transient', '=', false]] // Excludes temporary/wizard models
        ],
        {
            fields: ['model', 'name'],
            order: 'model asc'
        }
    ]);
}


async function getProducts(currentUid) {
    if (!currentUid) return alert("Please connect first.");

    await jsonRpcCall('object',
        'execute_kw',
        [

            ODOO_DB,
            currentUid,
            ODOO_API_KEY
            ,
            'product.product',
            'search_read',
            [[]], // Empty array [] gets ALL records
            {
                fields: ['id', 'name', 'list_price', 'qty_available', 'default_code', 'type'],
                order: 'name asc'
            }
        ]);


}

app.get("/login", async (req, res) => {
    try {
        currentUid = await jsonRpcCall('common', 'authenticate', [ODOO_DB, ODOO_USERNAME, ODOO_API_KEY, {}]);
        req.session.currentUid = currentUid;
    } catch (error) {
        alert(error);
    }
})

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
})


app.get("/products", async (req, res) => {
    try {
        products = await jsonRpcCall('object',
            'execute_kw',
            [

                ODOO_DB,
                currentUid,
                ODOO_API_KEY
                ,
                'product.product',
                'search_read',
                [[]], // Empty array [] gets ALL records
                {
                    fields: ['id', 'name', 'list_price', 'qty_available', 'default_code', 'type'],
                    order: 'name asc'
                }
            ]);

        res.send(products);
    } catch (error) {
        console.error(error);
    }
})


app.post("/createProduct", async (req, res) => {
    const productName = req.body.product_name;
    const productPrice = req.body.product_price;

    await jsonRpcCall('object', 'execute_kw', [

        ODOO_DB,
        currentUid,
        ODOO_API_KEY
        ,
        'product.product',
        'create',
        [{ name: productName, list_price: productPrice }]
    ]);
}
)

app.get("/sales", async (req, res) => {
    try {
        sales = await jsonRpcCall(
            'object',         // 1. Service (always 'object' for data calls)
            'execute_kw',     // 2. Method
            [                 // 3. Arguments array

                ODOO_DB,
                currentUid,
                ODOO_API_KEY
                ,
                'sale.order',   // Model name for Sales Orders
                'search_read',  // ORM method
                [[]],           // Domain filter (empty = get all)
                {
                    fields: ['id', 'name', 'partner_id', 'amount_total', 'state'],
                    limit: 10
                }
            ]
        );
        res.send(sales);
    } catch (error) {
        console.error(error);
    }


    app.get("/createSale", async (req, res) => {
        try {
            const partnerId = req.body.partner_id;
            const productId = req.body.product_id;
            const productQty = req.body.product_qty;


            const sale = await jsonRpcCall(
                'object',
                'execute_kw',
                [

                    ODOO_DB,
                    currentUid,
                    ODOO_API_KEY,
                    'sale.order',
                    'create',
                    [{
                        partner_id: partnerId, // Reçoit uniquement l'ID entier

                        // Ajout d'articles via la commande One2many de l'ORM : [0, 0, { données }]
                        order_line: [
                            [0, 0, {
                                product_id: productId,
                                product_uom_qty: productQty
                            }]
                        ]
                    }]
                ]
            );

        } catch (error) {
            console.error(error)
        }



    })


})


app.post("/setProductImage", upload.single('product_image'), async (req, res) => {
    try {
        console.log("INSIDE SET PRODUCT IMAGE : ")
        if (!req.file) {
            return res.status(400).send("No image file selected");
        }

        console.log("Reqest : ", req.body)
        const file = req.file;
        const productId = parseInt(req.body.product_id, 10);
        console.log("File : ", file)


        const base64Image = req.file.buffer.toString('base64');

        await jsonRpcCall('object', 'execute_kw', [

            ODOO_DB,
            currentUid,
            ODOO_API_KEY,

            'product.product',
            'write',
            [
                [productId], // Product ID array
                {
                    'image_1920': base64Image
                }
            ]
        ]);


        res.redirect("/")


    } catch (error) {
        console.error(error)
    }
})


app.listen(PORT, () => {
    console.log("Server running on port ", PORT);
});