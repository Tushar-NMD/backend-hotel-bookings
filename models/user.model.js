const mongoose = require(`mongoose`);
const bcrypt = require(`bcryptjs`);

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80},
        email: { type: String, required: true, unique: true, lowercase: true, trim: true},
        password: { type: String, required: true, minlength: 6, select: false},
        role: { type: String, enum: [`user`, `admin`], default: `user`},
        avatarUrl: { type: String },

},
{ timestamps: true}
);

//Hash password befor save if modified
userSchema.pre(`save`, async function (next) {
    if (!this.isModified(`password`)) return next();
    const saltRounds = 10;
    this.password = await bcrypt.hash(this.password, saltRounds);
    next();
});

//Hide sensitive fields in to JSON
userSchema.methods.toJSON = function (){
    const obj = this.toObject();
    delete obj.password;
    return obj;
}

module.exports = mongoose.model(`user`, userSchema);