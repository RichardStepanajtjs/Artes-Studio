import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Commission } from './schemas/commissions.schema.js';
import { Model } from 'mongoose';
import { CreateCommissionDto } from './dto/create-commission.dto.js';

@Injectable()
export class CommissionsService {
    constructor(
        @InjectModel(Commission.name) private readonly model: Model<Commission>
    ) {}

    getCommissions(){
        return this.model.find().exec();
    }

    getCommissionsById(id: string){
        return this.model.findById(id).exec();
    }

    addCommission(dto: CreateCommissionDto){
        return this.model.create(dto);
    }

    updateCommission(id: string, dto: Partial<CreateCommissionDto>){
        return this.model.findByIdAndUpdate(id, dto, { new:true }).exec();
    }

    deleteCommission(id: string){
        return this.model.findByIdAndDelete(id).exec();
    }
}